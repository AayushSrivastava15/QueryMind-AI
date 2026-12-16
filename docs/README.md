# QueryMind AI Documentation Index

**Project:** QueryMind AI — *An Intelligent Cross-Platform Natural Language Interface for Oracle and PostgreSQL Databases*  
**Package Scope:** Pre-Implementation Requirements, Architecture, Benchmarking, Module Contracts, Traceability, and Delivery Roadmap

---

## Governance & Engineering Standards

| Document | Status | Purpose |
| :--- | :--- | :--- |
| [AGENTS.md](../AGENTS.md) | Active Engineering Standard | Master AI coding agent engineering rules, security invariants, strict 6-phase workflow, and quality gates. |
| [Software Requirements Specification (SRS v1.1)](./requirements/SRS.md) | Updated Draft, Pending Formal Approval | Primary requirements baseline covering Web MVP, Phase 2 Advanced Web, Phase 3 Desktop, Research Extensions, FR-01–FR-16, NFR-01–NFR-07, and MVP acceptance criteria. |

---

## Architecture & Design Specifications

| Document | Status | Purpose |
| :--- | :--- | :--- |
| [Logical Architecture Specification](./architecture/LOGICAL_ARCHITECTURE.md) | Proposed — Pending Review | Complete logical architecture (`QM-003.1`) covering system context, 21 components, end-to-end request lifecycle, AI architecture, Oracle/PostgreSQL isolation, schema intelligence, deterministic SQL governance, security/privacy boundaries, logical entities, deployment stages, failure handling, open trade-offs, and quality attributes. |
| [Module Specifications](./architecture/MODULE_SPECIFICATIONS.md) | Proposed — Pending Implementation Benchmarking | Acyclic module contracts defining responsibilities, boundaries, interfaces, inputs, outputs, dependencies, and failure behavior for Components `C1`–`C21`, Phase 3 Desktop Local Core, and Benchmark Framework. |
| [Requirements Traceability Matrix](./architecture/REQUIREMENTS_TRACEABILITY.md) | Proposed — Pending Review | Complete mapping from `SRS` v1.1 `FR-01`–`FR-16` and `NFR-01`–`NFR-07` to logical components, ADRs, roadmap phases, and planned verification tests. |
| [Technology Evaluation and Benchmarking Plan](./architecture/TECHNOLOGY_EVALUATION.md) | Proposed Evaluation Plan (`UNDER EVALUATION`) | Controlled sandbox evaluation methodology, datasets, scoring rubrics, and acceptance gates across AI models, SQL parsers, schema retrieval, backend/frontend stacks, DB drivers (including TNS/SCAN redirects), and Phase 3 desktop/local AI. |

---

## Architecture Decision Records (ADRs)

| ADR | Status | Summary |
| :--- | :--- | :--- |
| [ADR-001: Modular Monolith](./architecture/decisions/ADR-001-modular-monolith.md) | `PROPOSED` | Evaluates a strictly modularized single backend runtime for Phase 1–2 Web over premature microservices. |
| [ADR-002: AI Provider Abstraction](./architecture/decisions/ADR-002-ai-provider-abstraction.md) | `PROPOSED` | Unified AI Gateway and stateless Provider Adapter layer supporting QueryMind API, BYOK, Phase 3 Local AI, and 3-tier Model Catalogue without vendor lock-in. |
| [ADR-003: Deterministic SQL Governance](./architecture/decisions/ADR-003-deterministic-sql-governance.md) | `PROPOSED` | Separates untrusted AI generation from recursive AST parsing, deterministic policy checks, byte-for-byte approval binding, atomic claiming, and DB-enforced read-only/write transaction controls. |
| [ADR-004: Database Adapter Abstraction](./architecture/decisions/ADR-004-database-adapter-abstraction.md) | `PROPOSED` | Isolates Oracle (`C15`) and PostgreSQL (`C16`) adapters behind a common interface, structured connection fields, isolated pools, and engine-specific error/transaction handling. |
| [ADR-005: Hybrid Web & Desktop Deployment](./architecture/decisions/ADR-005-hybrid-web-desktop-deployment.md) | `PROPOSED` | Web-first delivery sharing frontend and core contracts with Phase 3 Windows/macOS Desktop (`Desktop Local Core`), keeping `QueryMind API` cloud-routed and Local AI strictly offline-capable. |
| [ADR-006: Schema Intelligence & Retrieval](./architecture/decisions/ADR-006-schema-intelligence-and-retrieval.md) | `UNDER EVALUATION` | Canonical Logical Schema Graph and pluggable retrieval interface enabling empirical benchmarking before selecting embeddings or vector storage. |
| [ADR-007: Credential & Trial Credit Security](./architecture/decisions/ADR-007-credential-and-trial-credit-security.md) | `PROPOSED` | AEAD envelope encryption with tenant/resource AAD, cache/pool eviction, Desktop OS Keychain default (no auto sync), atomic trial credit reservations, and decoupled audit retention. |

---

## Project Planning

| Document | Status | Purpose |
| :--- | :--- | :--- |
| [Phased Implementation Roadmap](./project/IMPLEMENTATION_ROADMAP.md) | Proposed Execution Plan — Pending Benchmarking | 12-phase engineering plan separating Web MVP (Phases 1–10), Phase 2 enhancements, Phase 3 Desktop expansion (Phase 11), and Research Evaluation (Phase 12) with dependencies, acceptance criteria, security/test gates, and Definitions of Done. |

---

## Recommended Next Milestone

1. Project owner reviews and approves `SRS` v1.1 and the `QM-003.1` pre-implementation documentation package.
2. Execute controlled benchmarking spikes per [TECHNOLOGY_EVALUATION.md](./architecture/TECHNOLOGY_EVALUATION.md) (starting with **Area B SQL Parsers**, **Area E Oracle/PostgreSQL Drivers**, **Area D Backend/Frontend Stacks**, and **Area A/C AI & Retrieval**).
3. Record empirical benchmark results in new/updated ADRs (`ACCEPTED`) before writing Phase 1 application scaffolding.
