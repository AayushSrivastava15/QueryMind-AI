const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { execFile, execFileSync, spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const path = require("node:path");

let autoUpdater = null;
try {
  ({ autoUpdater } = require("electron-updater"));
} catch {
  // Optional in unpackaged dev runs before dependencies are installed
}

const GITHUB_RELEASES_LATEST_URL =
  "https://api.github.com/repos/AayushSrivastava15/QueryMind-AI/releases/latest";
const UPDATE_CHECK_DELAY_MS = 6000;
const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

let currentUpdateState = {
  state: "idle",
  currentVersion: app.getVersion(),
  version: null,
  percent: 0,
  mode: process.platform === "win32" && app.isPackaged ? "native" : "external",
  downloadUrl: null,
  message: null,
  silent: false,
};
let updaterConfigured = false;
let updateCheckInFlight = false;
let updateCheckTimer = null;
let installInProgress = false;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

const EXTERNAL_AUTH_CALLBACK_PATH = "/__qm_desktop_auth_callback";
const CLOUD_API_PROXY_PREFIX = "/__qm_cloud_api";
const EXTERNAL_AUTH_TTL_MS = 5 * 60 * 1000;
const TITLEBAR_HEIGHT = 35; // 1px less than 36px (h-9) so the bottom 1px border stays continuous

const PROXY_REQUEST_HEADERS = [
  "authorization",
  "content-type",
  "accept",
  "x-correlation-id",
  "idempotency-key",
  "cache-control",
  "last-event-id",
];

let backendProcess = null;
let staticServer = null;
let mainWindow = null;
let activeUiPort = 0;
let pendingBrowserAuth = null;

// Ensure localhost resolves immediately to IPv4 loopback without IPv6 fallback lag
app.commandLine.appendSwitch("host-resolver-rules", "MAP localhost 127.0.0.1");

// Enforce single desktop instance on Windows/macOS so launching twice focuses existing window
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    focusMainWindow();
  });
}

const TITLEBAR_COLORS = {
  light: { color: "#dce3e7", symbolColor: "#1f2933" },
  dark: { color: "#0a0a0a", symbolColor: "#f5f5f5" },
};

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

ipcMain.on("qm:set-titlebar-theme", (_event, theme) => {
  if (!mainWindow || mainWindow.isDestroyed() || process.platform !== "win32") return;
  const palette = TITLEBAR_COLORS[theme === "dark" ? "dark" : "light"];
  mainWindow.setTitleBarOverlay({ ...palette, height: TITLEBAR_HEIGHT });
});

ipcMain.handle("qm:start-external-auth", async (_event, mode) => {
  if (!activeUiPort) {
    throw new Error("Local desktop UI server is not ready.");
  }
  const safeMode = mode === "signup" ? "signup" : "signin";
  const nonce = crypto.randomBytes(32).toString("hex");
  pendingBrowserAuth = {
    nonce,
    expiresAt: Date.now() + EXTERNAL_AUTH_TTL_MS,
  };
  const authUrl = `http://localhost:${activeUiPort}/login?desktop_browser_auth=1&mode=${safeMode}&nonce=${nonce}`;
  await shell.openExternal(authUrl);
  return { authUrl };
});

ipcMain.handle("qm:cancel-external-auth", () => {
  pendingBrowserAuth = null;
  return { ok: true };
});

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      server.close(() => resolve(addr.port));
    });
    server.on("error", reject);
  });
}

function loadOrCreateMasterKey(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const keyFile = path.join(dataDir, "vault-key.json");
  if (fs.existsSync(keyFile)) {
    const parsed = JSON.parse(fs.readFileSync(keyFile, "utf8"));
    if (parsed && typeof parsed.masterKeyBase64 === "string" && parsed.masterKeyBase64.length > 0) {
      return parsed.masterKeyBase64;
    }
  }
  const masterKeyBase64 = crypto.randomBytes(32).toString("base64");
  fs.writeFileSync(keyFile, JSON.stringify({ masterKeyBase64 }, null, 2), { mode: 0o600 });
  return masterKeyBase64;
}

function waitForBackendHealth(port, timeoutMs = 45000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      const req = http.get(
        { hostname: "127.0.0.1", port, path: "/api/v1/health", timeout: 2000 },
        (res) => {
          res.resume();
          if (res.statusCode === 200) {
            resolve();
            return;
          }
          retry();
        },
      );
      req.on("error", retry);
      req.on("timeout", () => {
        req.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - started > timeoutMs) {
        reject(new Error("Timed out waiting for local QueryMind backend to start."));
        return;
      }
      setTimeout(poll, 350);
    };
    poll();
  });
}

function resolveBundledPaths() {
  if (app.isPackaged) {
    return {
      frontendDir: path.join(process.resourcesPath, "frontend"),
      backendJar: path.join(process.resourcesPath, "backend", "querymind-backend.jar"),
      desktopConfigFile: path.join(process.resourcesPath, "backend", "desktop-config.json"),
      javaBin: path.join(
        process.resourcesPath,
        "backend",
        "runtime",
        "bin",
        process.platform === "win32" ? "java.exe" : "java",
      ),
    };
  }
  return {
    frontendDir: path.resolve(__dirname, "..", "frontend", "dist"),
    backendJar: path.resolve(
      __dirname,
      "..",
      "backend",
      "target",
      "querymind-backend-0.1.0-SNAPSHOT.jar",
    ),
    desktopConfigFile: path.resolve(__dirname, "resources", "backend", "desktop-config.json"),
    javaBin: "java",
  };
}

function readBundledDesktopConfig(configPath) {
  let firebaseProjectId = process.env.FIREBASE_PROJECT_ID ? process.env.FIREBASE_PROJECT_ID.trim() : "";
  let cloudApiBaseUrl = process.env.QUERYMIND_CLOUD_API_BASE_URL
    ? process.env.QUERYMIND_CLOUD_API_BASE_URL.trim()
    : "";
  try {
    if (configPath && fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, "utf8").replace(/^\uFEFF/, "");
      const parsed = JSON.parse(raw);
      if (!firebaseProjectId && parsed && typeof parsed.firebaseProjectId === "string") {
        firebaseProjectId = parsed.firebaseProjectId.trim();
      }
      if (!cloudApiBaseUrl && parsed && typeof parsed.cloudApiBaseUrl === "string") {
        cloudApiBaseUrl = parsed.cloudApiBaseUrl.trim();
      }
    }
  } catch {
    // ignore missing or unreadable optional config
  }
  return { firebaseProjectId, cloudApiBaseUrl };
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function handleExternalAuthCallback(req, res, port) {
  const allowedOrigins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
  const origin = req.headers.origin || "";
  if (origin && !allowedOrigins.has(origin)) {
    res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: false, error: "Forbidden origin" }));
    return;
  }

  readJsonBody(req)
    .then((payload) => {
      if (
        !pendingBrowserAuth ||
        typeof payload?.nonce !== "string" ||
        payload.nonce !== pendingBrowserAuth.nonce ||
        Date.now() > pendingBrowserAuth.expiresAt
      ) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "Sign-in session expired or invalid. Please start sign-in again from QueryMind Desktop." }));
        return;
      }

      const status = payload.status;
      if (status === "success") {
        if (!payload.googleIdToken && !payload.googleAccessToken) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "Missing OAuth credential token." }));
          return;
        }
        pendingBrowserAuth = null;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("qm:external-auth-result", {
            status: "success",
            googleIdToken: typeof payload.googleIdToken === "string" ? payload.googleIdToken : null,
            googleAccessToken:
              typeof payload.googleAccessToken === "string" ? payload.googleAccessToken : null,
            email: typeof payload.email === "string" ? payload.email : null,
            displayName: typeof payload.displayName === "string" ? payload.displayName : null,
          });
          focusMainWindow();
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (status === "cancelled") {
        pendingBrowserAuth = null;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("qm:external-auth-result", {
            status: "cancelled",
            message: "Browser sign-in was cancelled.",
          });
          focusMainWindow();
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: "Unsupported callback status." }));
    })
    .catch(() => {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: "Invalid callback payload." }));
    });
}

function normalizeCloudApiBaseUrl(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return trimmed.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function handleCloudApiProxy(req, res, port, cloudBaseUrl) {
  const allowedOrigins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
  const origin = req.headers.origin || "";
  if (origin && !allowedOrigins.has(origin)) {
    res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        success: false,
        error: { code: "FORBIDDEN_ORIGIN", message: "Forbidden origin." },
      }),
    );
    return;
  }

  const rawUrl = req.url || CLOUD_API_PROXY_PREFIX;
  const suffix = rawUrl.slice(CLOUD_API_PROXY_PREFIX.length);
  let targetUrl;
  try {
    targetUrl = new URL(`${cloudBaseUrl}${suffix}`);
  } catch {
    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        success: false,
        error: { code: "INVALID_TARGET_URL", message: "Invalid cloud API target URL." },
      }),
    );
    return;
  }

  const forwardHeaders = {};
  for (const name of PROXY_REQUEST_HEADERS) {
    if (req.headers[name] !== undefined) {
      forwardHeaders[name] = req.headers[name];
    }
  }
  const client = targetUrl.protocol === "https:" ? https : http;
  const upstreamReq = client.request(
    targetUrl,
    {
      method: req.method,
      headers: forwardHeaders,
    },
    (upstreamRes) => {
      const responseHeaders = {};
      for (const [key, value] of Object.entries(upstreamRes.headers)) {
        const lower = key.toLowerCase();
        if (lower === "transfer-encoding" || lower === "connection") continue;
        if (value !== undefined) {
          responseHeaders[key] = value;
        }
      }
      res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
      upstreamRes.pipe(res);
    },
  );

  upstreamReq.on("error", () => {
    if (res.headersSent) {
      res.end();
      return;
    }
    res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        success: false,
        error: {
          code: "CLOUD_API_UNREACHABLE",
          message: "Unable to reach the QueryMind Cloud API server.",
        },
      }),
    );
  });

  req.on("aborted", () => {
    upstreamReq.destroy();
  });

  req.pipe(upstreamReq);
}

function startStaticFrontendServer(frontendDir, port, cloudApiBaseUrl) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];

      if (req.method === "POST" && reqPath === EXTERNAL_AUTH_CALLBACK_PATH) {
        handleExternalAuthCallback(req, res, port);
        return;
      }

      if (
        cloudApiBaseUrl &&
        (reqPath === CLOUD_API_PROXY_PREFIX || reqPath.startsWith(`${CLOUD_API_PROXY_PREFIX}/`))
      ) {
        handleCloudApiProxy(req, res, port, cloudApiBaseUrl);
        return;
      }

      const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
      let filePath = path.join(frontendDir, safeRel === "/" ? "index.html" : safeRel);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(frontendDir, "index.html");
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(port, "127.0.0.1", () => resolve(server));
    server.on("error", reject);
  });
}

function clearUpdateCheckTimer() {
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
}

function stopSidecars() {
  clearUpdateCheckTimer();
  const proc = backendProcess;
  backendProcess = null;
  if (proc) {
    try {
      proc.kill();
    } catch {
      // ignore if already exited
    }
    if (
      process.platform === "win32" &&
      proc.exitCode === null &&
      proc.pid &&
      currentUpdateState.state === "downloaded"
    ) {
      try {
        execFileSync("taskkill", ["/pid", String(proc.pid), "/t", "/f"], {
          windowsHide: true,
          stdio: "ignore",
          timeout: 2000,
        });
      } catch {
        // ignore if process tree already exited
      }
    }
  }
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
}

async function stopSidecarsAndWait(timeoutMs = 3000) {
  clearUpdateCheckTimer();
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  const proc = backendProcess;
  backendProcess = null;
  if (!proc || proc.exitCode !== null) {
    return;
  }

  const startedAt = Date.now();
  const waitForExit = (maxWaitMs) =>
    new Promise((resolve) => {
      if (proc.exitCode !== null || maxWaitMs <= 0) {
        resolve(proc.exitCode !== null);
        return;
      }
      const timer = setTimeout(() => {
        proc.removeListener("exit", onExit);
        resolve(false);
      }, maxWaitMs);
      const onExit = () => {
        clearTimeout(timer);
        resolve(true);
      };
      proc.once("exit", onExit);
    });

  try {
    proc.kill();
  } catch {
    // ignore if already exited
  }

  const exited = await waitForExit(Math.min(1500, timeoutMs));
  if (!exited && process.platform === "win32" && proc.pid) {
    try {
      await new Promise((resolve) => {
        execFile(
          "taskkill",
          ["/pid", String(proc.pid), "/t", "/f"],
          { windowsHide: true },
          () => resolve(),
        );
      });
    } catch {
      // ignore taskkill errors
    }
    const remaining = Math.max(0, timeoutMs - (Date.now() - startedAt));
    await waitForExit(remaining);
  }
}

async function boot() {
  const paths = resolveBundledPaths();
  if (!fs.existsSync(paths.backendJar)) {
    dialog.showErrorBox(
      "QueryMind AI Backend Missing",
      `Could not find backend JAR at:\n${paths.backendJar}\n\nRun desktop/build-windows.ps1 first.`,
    );
    app.quit();
    return;
  }
  if (!fs.existsSync(paths.frontendDir)) {
    dialog.showErrorBox(
      "QueryMind AI Frontend Missing",
      `Could not find built frontend at:\n${paths.frontendDir}\n\nRun desktop/build-windows.ps1 first.`,
    );
    app.quit();
    return;
  }

  const dataDir = path.join(app.getPath("userData"), "data");
  const masterKeyBase64 = loadOrCreateMasterKey(dataDir);
  const sessionToken = crypto.randomBytes(32).toString("hex");
  const backendPort = await findFreePort();
  const uiPort = await findFreePort();
  activeUiPort = uiPort;
  const javaExecutable = fs.existsSync(paths.javaBin) ? paths.javaBin : "java";
  const { firebaseProjectId, cloudApiBaseUrl } = readBundledDesktopConfig(paths.desktopConfigFile);
  const normalizedCloudApi = normalizeCloudApiBaseUrl(cloudApiBaseUrl);

  staticServer = await startStaticFrontendServer(paths.frontendDir, uiPort, normalizedCloudApi);

  backendProcess = spawn(
    javaExecutable,
    [
      "-Dspring.profiles.active=desktop",
      `-Dserver.port=${backendPort}`,
      "-jar",
      paths.backendJar,
    ],
    {
      env: {
        ...process.env,
        QUERYMIND_DESKTOP_DATA_DIR: dataDir.replace(/\\/g, "/"),
        QUERYMIND_MASTER_KEY_BASE64: masterKeyBase64,
        QUERYMIND_DESKTOP_SESSION_TOKEN: sessionToken,
        FIREBASE_PROJECT_ID: firebaseProjectId,
        CORS_ALLOWED_ORIGINS: `http://localhost:${uiPort},http://127.0.0.1:${uiPort}`,
      },
      stdio: "ignore",
      windowsHide: true,
    },
  );

  try {
    await waitForBackendHealth(backendPort);
  } catch (err) {
    stopSidecars();
    dialog.showErrorBox("Startup Error", err.message);
    app.quit();
    return;
  }

  process.env.QM_API_BASE_URL = `http://127.0.0.1:${backendPort}/api/v1`;
  process.env.QM_CLOUD_API_BASE_URL = normalizedCloudApi
    ? `http://localhost:${uiPort}${CLOUD_API_PROXY_PREFIX}`
    : "";
  process.env.QM_SESSION_TOKEN = sessionToken;

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    show: false,
    backgroundColor: "#000000",
    title: "QueryMind AI",
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    titleBarStyle: "hidden",
    titleBarOverlay:
      process.platform === "win32"
        ? { ...TITLEBAR_COLORS.dark, height: TITLEBAR_HEIGHT }
        : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.webContents.on("did-finish-load", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.setZoomFactor(1.0);
    }
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    if (errorCode === -3) return; // ignore aborted navigation
    dialog.showErrorBox(
      "QueryMind AI UI Load Error",
      `Failed to load desktop interface (${errorCode}): ${errorDescription}\nURL: ${validatedURL}`,
    );
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    dialog.showErrorBox(
      "QueryMind AI Renderer Error",
      `The desktop window stopped unexpectedly (reason: ${details.reason}).`,
    );
  });

  mainWindow.once("ready-to-show", () => {
    focusMainWindow();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Block browser-style refresh shortcuts so the desktop app behaves like a native window
  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const key = input.key.toLowerCase();
    const isReload = key === "f5" || ((input.control || input.meta) && key === "r");
    const isBackForward = input.alt && (key === "arrowleft" || key === "arrowright");
    const isDevTools =
      app.isPackaged &&
      (key === "f12" || ((input.control || input.meta) && input.shift && (key === "i" || key === "j")));
    if (isReload || isBackForward || isDevTools) {
      event.preventDefault();
    }
  });

  // Route any external https links directly to the user's default system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:") {
        void shell.openExternal(url);
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: "deny" };
  });

  await mainWindow.loadURL(`http://localhost:${uiPort}/`);
  setTimeout(() => {
    void checkForUpdates(true);
  }, UPDATE_CHECK_DELAY_MS);
  clearUpdateCheckTimer();
  updateCheckTimer = setInterval(() => {
    void checkForUpdates(true);
  }, UPDATE_CHECK_INTERVAL_MS);
  if (typeof updateCheckTimer.unref === "function") {
    updateCheckTimer.unref();
  }
}

function broadcastUpdateState(partial) {
  currentUpdateState = {
    ...currentUpdateState,
    currentVersion: app.getVersion(),
    ...partial,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("qm:update-status", currentUpdateState);
  }
}

function parseSemver(raw) {
  const clean = String(raw || "").trim().replace(/^v/i, "").split("-")[0];
  const parts = clean.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null;
  return parts.slice(0, 3);
}

function isNewerVersion(candidate, current) {
  const a = parseSemver(candidate);
  const b = parseSemver(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function configureAutoUpdaterIfNeeded() {
  if (updaterConfigured || !autoUpdater || !app.isPackaged || process.platform !== "win32") {
    return;
  }
  updaterConfigured = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableWebInstaller = true;

  autoUpdater.on("checking-for-update", () => {
    broadcastUpdateState({ state: "checking", percent: 0, message: null });
  });
  autoUpdater.on("update-available", (info) => {
    broadcastUpdateState({
      state: "downloading",
      version: String(info?.version || "").replace(/^v/i, "") || null,
      mode: "native",
      downloadUrl: null,
      percent: 0,
      message: null,
    });
  });
  autoUpdater.on("update-not-available", () => {
    broadcastUpdateState({
      state: "up-to-date",
      version: app.getVersion(),
      mode: "native",
      downloadUrl: null,
      percent: 0,
      message: null,
    });
  });
  autoUpdater.on("download-progress", (progress) => {
    broadcastUpdateState({
      state: "downloading",
      percent: Math.max(0, Math.min(100, Math.round(Number(progress?.percent || 0)))),
      mode: "native",
      message: null,
    });
  });
  autoUpdater.on("update-downloaded", (info) => {
    broadcastUpdateState({
      state: "downloaded",
      version: String(info?.version || currentUpdateState.version || "").replace(/^v/i, "") || null,
      percent: 100,
      mode: "native",
      message: null,
      silent: false,
    });
  });
  autoUpdater.on("error", (err) => {
    broadcastUpdateState({
      state: "error",
      percent: 0,
      message: err?.message ? String(err.message).slice(0, 120) : "Update check failed.",
    });
  });
}

async function checkGithubLatestRelease(silent) {
  broadcastUpdateState({ state: "checking", percent: 0, message: null, silent });
  const res = await fetch(GITHUB_RELEASES_LATEST_URL, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "QueryMind-Desktop",
    },
  });
  if (!res.ok) {
    throw new Error(`Release check returned HTTP ${res.status}.`);
  }
  const data = await res.json();
  const latestVersion = String(data?.tag_name || "").replace(/^v/i, "");
  const currentVersion = app.getVersion();

  if (latestVersion && isNewerVersion(latestVersion, currentVersion)) {
    const ext = process.platform === "darwin" ? ".dmg" : ".exe";
    const assets = Array.isArray(data?.assets) ? data.assets : [];
    const match = assets.find(
      (asset) =>
        typeof asset?.name === "string" &&
        asset.name.toLowerCase().endsWith(ext) &&
        typeof asset?.browser_download_url === "string" &&
        asset.browser_download_url.startsWith("https://"),
    );
    const fallbackUrl =
      typeof data?.html_url === "string" && data.html_url.startsWith("https://")
        ? data.html_url
        : null;
    broadcastUpdateState({
      state: "available",
      version: latestVersion,
      mode: "external",
      downloadUrl: match?.browser_download_url || fallbackUrl,
      percent: 0,
      message: null,
      silent,
    });
    return;
  }

  broadcastUpdateState({
    state: "up-to-date",
    version: currentVersion,
    mode: "external",
    downloadUrl: null,
    percent: 0,
    message: null,
    silent,
  });
}

async function checkForUpdates(silent = false) {
  if (
    updateCheckInFlight ||
    currentUpdateState.state === "downloading" ||
    currentUpdateState.state === "downloaded"
  ) {
    return currentUpdateState;
  }
  updateCheckInFlight = true;
  currentUpdateState = { ...currentUpdateState, silent };
  try {
    if (app.isPackaged && process.platform === "win32" && autoUpdater) {
      configureAutoUpdaterIfNeeded();
      await autoUpdater.checkForUpdates();
    } else {
      await checkGithubLatestRelease(silent);
    }
  } catch (err) {
    broadcastUpdateState({
      state: "error",
      percent: 0,
      message: err?.message ? String(err.message).slice(0, 120) : "Unable to check for updates.",
      silent,
    });
  } finally {
    updateCheckInFlight = false;
  }
  return currentUpdateState;
}

ipcMain.handle("qm:get-update-state", () => currentUpdateState);

ipcMain.handle("qm:check-for-updates", async () => checkForUpdates(false));

ipcMain.handle("qm:download-update", async () => {
  if (currentUpdateState.mode === "native" && autoUpdater && app.isPackaged) {
    broadcastUpdateState({ state: "downloading", percent: 0, message: null, silent: false });
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      broadcastUpdateState({
        state: "error",
        percent: 0,
        message: err?.message ? String(err.message).slice(0, 120) : "Download failed.",
        silent: false,
      });
      return { ok: false };
    }
  }

  const targetUrl = currentUpdateState.downloadUrl;
  if (typeof targetUrl === "string" && targetUrl.startsWith("https://")) {
    await shell.openExternal(targetUrl);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle("qm:quit-and-install", async () => {
  if (installInProgress) {
    return { ok: true };
  }
  if (autoUpdater && app.isPackaged && process.platform === "win32") {
    installInProgress = true;
    await stopSidecarsAndWait();
    autoUpdater.quitAndInstall(true, true);
    return { ok: true };
  }
  return { ok: false };
});

if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
    void boot();
  });
}

app.on("before-quit", stopSidecars);
app.on("window-all-closed", () => {
  stopSidecars();
  if (process.platform !== "darwin") {
    app.quit();
  }
});
