# QueryMind AI Frontend Foundation

React + TypeScript + Vite web application foundation for QueryMind AI.

---

## Folder Structure

```text
src/
├── app/                # Application router configuration
├── components/
│   ├── common/         # Reusable UI components (StatusBanner, etc.)
│   └── layout/         # Shared AppLayout shell
├── config/             # Environment configuration (env.ts)
├── features/
│   └── foundation/     # Foundation landing & 404 routes + tests
├── services/           # Centralized API client (apiClient.ts)
├── styles/             # Global styles
├── test/               # Vitest setup
├── types/              # Centralized TypeScript API types
├── App.tsx             # Root component
└── main.tsx            # Entry point
```

---

## Configuration

Copy `.env.example` to `.env.local` if customization is needed (never put secrets in `VITE_*` variables):

- `VITE_API_BASE_URL` (default: `/api/v1`)
- `VITE_DEV_PROXY_TARGET` (default: `http://localhost:8080`)

---

## Windows Commands (PowerShell)

> Use `npm.cmd` if PowerShell execution policy blocks `npm.ps1`.

```powershell
# Install dependencies
npm.cmd install

# Run unit/component tests
npm.cmd test

# Start development server (http://localhost:5173, proxies /api -> http://localhost:8080)
npm.cmd run dev

# Type-check and build production bundle
npm.cmd run build
```
