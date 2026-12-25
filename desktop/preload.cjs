const { contextBridge, ipcRenderer } = require("electron");

const apiBaseUrl = process.env.QM_API_BASE_URL || "http://127.0.0.1:18080/api/v1";
const cloudApiBaseUrl = process.env.QM_CLOUD_API_BASE_URL || "";
const sessionToken = process.env.QM_SESSION_TOKEN || "";

contextBridge.exposeInMainWorld("querymindDesktop", {
  isDesktop: true,
  apiBaseUrl,
  cloudApiBaseUrl,
  sessionToken,
  platform: process.platform,
  setTitleBarTheme: (theme) => {
    if (theme === "light" || theme === "dark") {
      ipcRenderer.send("qm:set-titlebar-theme", theme);
    }
  },
  startExternalAuth: (mode) => ipcRenderer.invoke("qm:start-external-auth", mode),
  cancelExternalAuth: () => ipcRenderer.invoke("qm:cancel-external-auth"),
  onExternalAuthResult: (callback) => {
    if (typeof callback !== "function") return () => undefined;
    const listener = (_event, payload) => {
      callback(payload);
    };
    ipcRenderer.on("qm:external-auth-result", listener);
    return () => {
      ipcRenderer.removeListener("qm:external-auth-result", listener);
    };
  },
  getUpdateState: () => ipcRenderer.invoke("qm:get-update-state"),
  checkForUpdates: () => ipcRenderer.invoke("qm:check-for-updates"),
  downloadUpdate: () => ipcRenderer.invoke("qm:download-update"),
  quitAndInstall: () => ipcRenderer.invoke("qm:quit-and-install"),
  onUpdateStatus: (callback) => {
    if (typeof callback !== "function") return () => undefined;
    const listener = (_event, payload) => {
      callback(payload);
    };
    ipcRenderer.on("qm:update-status", listener);
    return () => {
      ipcRenderer.removeListener("qm:update-status", listener);
    };
  },
});
