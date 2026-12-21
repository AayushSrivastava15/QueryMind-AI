# QueryMind AI Desktop (Electron)

Windows-first Electron wrapper for **QueryMind AI**, with macOS support ready via `electron-builder`.

## How It Works (Postman-Style Local Mode)
- Starts the Spring Boot backend locally on a random `127.0.0.1` port with `-Dspring.profiles.active=desktop`.
- Uses an embedded **H2 file database** (Oracle compatibility mode) inside `%APPDATA%\QueryMindAI\data\` — no external DB setup required.
- Generates and persists a local 256-bit AES-256-GCM vault key (`vault-key.json`) on first launch.
- Generates a fresh random per-launch session token injected via a sandboxed `preload.cjs` bridge (`contextIsolation: true`, `nodeIntegration: false`).
- Serves `frontend/dist` on a local loopback port so React Router navigation works cleanly on refresh.
- On the login screen, users can click **"Continue without signing in (Local Mode)"** to work completely offline.

## Build Windows Installer (`.exe`)
From the repo root in PowerShell:

```powershell
.\desktop\build-windows.ps1
```

This script:
1. Builds `frontend/dist`
2. Packages `backend/target/querymind-backend-0.1.0-SNAPSHOT.jar`
3. Bundles a trimmed Java runtime via `jlink` (so users don't need Java installed)
4. Runs `electron-builder --win nsis` to produce `desktop/dist/QueryMind AI-Setup-0.1.0.exe`

## Test Locally Without Packaging Installer
```powershell
.\desktop\build-windows.ps1 -SkipInstaller
cd desktop
npm.cmd install
npm.cmd start
```

## Build macOS `.dmg` Later
On macOS (or a GitHub Actions `macos-latest` runner):
```bash
cd desktop && npm install && npm run dist:mac
```
