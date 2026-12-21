const { contextBridge, ipcRenderer } = require("electron");

const apiBaseUrl = process.env.QM_API_BASE_URL || "http://127.0.0.1:18080/api/v1";
const sessionToken = process.env.QM_SESSION_TOKEN || "";

contextBridge.exposeInMainWorld("querymindDesktop", {
  isDesktop: true,
  apiBaseUrl,
  sessionToken,
  platform: process.platform,
  setTitleBarTheme: (theme) => {
    if (theme === "light" || theme === "dark") {
      ipcRenderer.send("qm:set-titlebar-theme", theme);
    }
  },
});
