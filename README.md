# QueryMind AI

An intelligent cross-platform natural-language interface for **Oracle** and **PostgreSQL** databases, built with strict separation between untrusted AI SQL generation and deterministic SQL governance.

---

## Repository Structure

```text
QueryMind-AI/
├── AGENTS.md                   # Master engineering and security standards
├── README.md                   # Root project guide (this file)
├── backend/                    # Spring Boot (Java 21 + Maven) modular monolith foundation
├── frontend/                   # React + TypeScript + Vite web application foundation
└── docs/                       # SRS, Logical Architecture, ADRs, Module Specs, Roadmap
```

---

## Prerequisites (Windows)

- **Java:** JDK 21 (`JAVA_HOME` pointing to JDK 21)
- **Maven:** Included via Maven Wrapper (`backend\mvnw.cmd`, no global Maven install required)
- **Node.js:** v20+ (verified with v24.19.0) and `npm.cmd`

---

## Quick Start on Windows (PowerShell)

### 1. Backend (`backend/`)

```powershell
cd backend
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

- Default API base URL: `http://localhost:8080/api/v1`
- Health check: `GET http://localhost:8080/api/v1/health`
- See [backend/README.md](./backend/README.md) for configuration and build commands.

### 2. Frontend (`frontend/`)

> Note: On Windows PowerShell where script execution policy restricts `npm.ps1`, use `npm.cmd`.

```powershell
cd frontend
npm.cmd install
npm.cmd test
npm.cmd run dev
```

- Default UI URL: `http://localhost:5173`
- Vite proxies `/api/*` requests to `http://localhost:8080` by default.
- See [frontend/README.md](./frontend/README.md) for environment variables and build commands.

---

## Documentation

See [docs/README.md](./docs/README.md) for the full architecture, requirements, ADR, and roadmap index.
