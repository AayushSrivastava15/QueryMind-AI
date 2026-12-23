const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

let backendProcess = null;
let staticServer = null;
let mainWindow = null;

// Ensure localhost resolves immediately to IPv4 loopback without IPv6 fallback lag
app.commandLine.appendSwitch("host-resolver-rules", "MAP localhost 127.0.0.1");

const TITLEBAR_COLORS = {
  light: { color: "#dce3e7", symbolColor: "#263238" },
  dark: { color: "#111722", symbolColor: "#e8edf3" },
};

ipcMain.on("qm:set-titlebar-theme", (_event, theme) => {
  if (!mainWindow || mainWindow.isDestroyed() || process.platform !== "win32") return;
  const palette = TITLEBAR_COLORS[theme === "dark" ? "dark" : "light"];
  mainWindow.setTitleBarOverlay({ ...palette, height: 36 });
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
    javaBin: "java",
  };
}

function startStaticFrontendServer(frontendDir, port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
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

function stopSidecars() {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
}

function isTrustedAuthPopupUrl(rawUrl) {
  if (!rawUrl || rawUrl === "about:blank") {
    // Firebase JS SDK opens about:blank synchronously before navigating to the OAuth handler
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "accounts.google.com" ||
      host.endsWith(".google.com") ||
      host.endsWith(".googleapis.com") ||
      host.endsWith(".firebaseapp.com") ||
      host.endsWith(".web.app")
    );
  } catch {
    return false;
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
  const javaExecutable = fs.existsSync(paths.javaBin) ? paths.javaBin : "java";

  staticServer = await startStaticFrontendServer(paths.frontendDir, uiPort);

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
  process.env.QM_SESSION_TOKEN = sessionToken;

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    show: false,
    backgroundColor: "#0b0f16",
    title: "QueryMind AI",
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    titleBarStyle: "hidden",
    titleBarOverlay:
      process.platform === "win32"
        ? { ...TITLEBAR_COLORS.dark, height: 36 }
        : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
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

  // Allow Firebase/Google OAuth sign-in popups as child windows; route external https links to OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isTrustedAuthPopupUrl(url)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          parent: mainWindow || undefined,
          modal: false,
          autoHideMenuBar: true,
          backgroundColor: "#0b0f16",
          title: "Sign in — QueryMind AI",
          icon: path.join(__dirname, "icon.png"),
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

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
}

app.whenReady().then(() => {
  void boot();
});

app.on("before-quit", stopSidecars);
app.on("window-all-closed", () => {
  stopSidecars();
  if (process.platform !== "darwin") {
    app.quit();
  }
});
