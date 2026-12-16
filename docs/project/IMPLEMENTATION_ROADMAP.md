# QueryMind AI: Phased Implementation Roadmap

**Project:** QueryMind AI  
**Document Status:** Proposed Execution Plan — Pending Architecture & Benchmark Sign-Off  
**Baseline:** [SRS.md](../requirements/SRS.md) v1.1, [LOGICAL_ARCHITECTURE.md](../architecture/LOGICAL_ARCHITECTURE.md), [TECHNOLOGY_EVALUATION.md](../architecture/TECHNOLOGY_EVALUATION.md)  
**Release Classification Key:**
- **Web MVP (Phase 1 Release):** Phases 1–10 (core capabilities scoped to Web MVP per `SRS` §2.1 & §13)
- **Advanced Web Platform (Phase 2 Release):** Phase 2-tagged enhancements in Phases 4, 5, 8, 9, and 12 (`SRS` §2.2)
- **Desktop Expansion (Phase 3 Release):** Phase 11 (`SRS` §2.3)
- **Research & Benchmarking Track:** Phase 12 (`SRS` §2.4, §10)

> **Prerequisite Gate:** No implementation phase that locks a framework, SQL parser, database driver, AI model, retrieval store, KMS, or desktop packager may proceed until the corresponding evaluation in [TECHNOLOGY_EVALUATION.md](../architecture/TECHNOLOGY_EVALUATION.md) is executed and approved by the project owner.

---

## Phase 1: Repository and Application Foundation *(Web MVP Foundation)*

- **Objective:** Establish the benchmark-approved repository layout, backend modular monolith skeleton (`ADR-001`), shared frontend shell, operational persistence migrations framework, secret-management boundary, structured observability (`C21`), and CI verification pipeline.
- **Scope:**
  - *Web MVP:* Project scaffolding for approved backend/frontend stacks (`UNDER EVALUATION`), environment configuration validation, correlation IDs, redacted logging, health checks, and CI lint/build/test gates.
  - *Excluded:* Application business features, hardcoded secrets, production sample data.
- **Dependencies:** Pre-implementation doc approval (`QM-003.1`), `TECHNOLOGY_EVALUATION.md` Area D (backend/frontend stack) and KMS/Operational store selection.
- **Modules:** `C1` (shell), `C3` (API base/DTO validation), `C21` (observability/logging), operational store & migration runner.
- **Expected Inputs and Outputs:**
  - *Inputs:* Approved stack ADRs, environment config schemas, CI rules from `AGENTS.md`.
  - *Outputs:* Buildable modular monolith skeleton, UI shell, migration tooling, structured redacted logger, passing CI smoke checks.
- **Deliverables:** Monorepo/workspace structure with module boundary checks, initial CI pipeline (lint, typecheck, unit test, secret scan), base `C3` error envelope, base `C21` telemetry pipeline.
- **Acceptance Criteria:** Clean build and lint across frontend/backend; zero secrets in repo; CI verifies module dependency acyclicity and zero unredacted secret fields in logs.
- **Security Requirements:** Enforce `AGENTS.md` §2B (no hardcoded secrets/URLs), §9 (log redaction), CSP/CORS/TLS defaults, request size limits.
- **Testing Requirements:** Build/lint verification, CI secret-scan test, API health-check & error-envelope contract tests, log-redaction unit tests.
- **Definition of Done:** Skeleton builds cleanly in CI, all foundation tests pass, no placeholder business logic exists (`AGENTS.md` §2A).

---

## Phase 2: Authentication and Workspace Management *(Web MVP)*

- **Objective:** Implement authenticated user access, session/token management, RBAC (`Application User`, `Database Connection Owner`, `Platform Administrator`, `Developer`), and strict tenant/workspace isolation (`SRS` FR-01, NFR-01).
- **Scope:**
  - *Web MVP:* Registration/login via approved IdP/auth boundary (`C2`), workspace ownership/isolation (`C4`), per-user/workspace scoped API enforcement, workspace/account deletion with decoupled audit retention (`§10.1`).
  - *Deferred:* Unrestricted enterprise multi-tenant SaaS org-billing administration (`SRS` §2.5).
- **Dependencies:** Phase 1.
- **Modules:** `C1`, `C2`, `C3`, `C4`, `C20`, `C21`.
- **Expected Inputs and Outputs:**
  - *Inputs:* User credentials/OIDC tokens, workspace creation/update/delete requests.
  - *Outputs:* Verified `SecurityContext`, workspace records, `401/403` denials, redacted auth/deletion audit events.
- **Deliverables:** Identity integration (`C2`), RBAC middleware, `Workspace` persistence migrations, deletion cascade preserving `Audit Event` snapshots (`§10.1`).
- **Acceptance Criteria:** Users authenticate securely; cross-workspace reads/writes return `403`; workspace deletion purges workspace-owned credentials/data while preserving immutable audit history.
- **Security Requirements:** Fail-closed token validation, server-side tenant ID extraction (never trusting client-supplied `tenantId`/`userId`), brute-force/API rate limiting.
- **Testing Requirements:** AuthN success/failure tests, expired/tampered token tests, cross-tenant authorization negative tests, workspace deletion + audit preservation tests.
- **Definition of Done:** All auth and workspace isolation unit/integration/security tests pass; code inspected against `AGENTS.md` §12.

---

## Phase 3: Secure Oracle and PostgreSQL Connectivity *(Web MVP)*

- **Objective:** Deliver isolated remote Oracle (`C15`) and PostgreSQL (`C16`) database connectivity, encrypted credential storage, SSRF egress protections, and isolated connection pooling (`SRS` FR-02, `ADR-004`, `ADR-007`).
- **Scope:**
  - *Web MVP:* Remote network-accessible Oracle and PostgreSQL connections using **structured discrete fields only** (raw TNS/multi-host strings disallowed), TLS/SSL support, connectivity test, multiple saved connections, disconnect/delete lifecycle.
  - *Deferred to Phase 3 Desktop (Roadmap Phase 11):* Native localhost/local DB connectivity (`SRS` §2.5).
- **Dependencies:** Phase 2, `TECHNOLOGY_EVALUATION.md` Area E (driver & TNS/SCAN redirect benchmarking) and KMS/AEAD selection.
- **Modules:** `C1`, `C3`, `C5`, `C15`, `C16`, `C20`, `C21`.
- **Expected Inputs and Outputs:**
  - *Inputs:* Structured connection DTOs, test/connect/disconnect/delete commands, deployment SSRF egress policy.
  - *Outputs:* AEAD+AAD encrypted connection records, `connectionConfigVersion`/target fingerprint, connectivity probe status, tenant-isolated pools, egress/audit events.
- **Deliverables:** `Database Connection` migrations, AEAD+AAD credential service, SSRF egress/DNS-rebinding validator, `C15` Oracle adapter, `C16` PostgreSQL adapter, global/per-connection pool manager.
- **Acceptance Criteria:** Users can configure, test, use, disconnect, and delete remote Oracle and PostgreSQL connections; passwords never appear in API responses or logs; SSRF probes to loopback/link-local/metadata/unallowed private IPs fail before socket dial.
- **Security Requirements:** AEAD + `(workspaceId, userId, connectionId)` AAD, cache eviction & pool drain on update/delete, DNS rebinding + connect-time IP check, Oracle listener/SCAN redirect containment, TLS enforcement.
- **Testing Requirements:** Independent Oracle & PG sandbox connection tests, invalid credential tests, SSRF/DNS-rebinding negative tests, pool isolation & eviction tests, connection deletion credential-purge tests.
- **Definition of Done:** Oracle and PostgreSQL connectivity suites and SSRF security tests pass against isolated sandbox containers.

---

## Phase 4: Database Schema Intelligence *(Web MVP + Phase 2 RAG)*

- **Objective:** Implement schema introspection across Oracle and PostgreSQL, canonical schema normalization, single-flight caching/invalidation, and pluggable relevant-schema retrieval (`SRS` FR-03, `ADR-006`).
- **Scope:**
  - *Web MVP:* Introspection of schemas, tables, columns/types, PKs, FKs, constraints, indexes, views, Oracle materialized views & cycle-guarded synonyms, PG enums, and untrusted-tagged comments; canonical Logical Schema Graph; initial benchmarked retrieval baseline; manual/TTL/drift refresh with single-flight protection.
  - *Phase 2 Web Enhancement:* Expanded Schema-Aware RAG (dense/hybrid retrieval + reranking if validated by Area C benchmarks).
- **Dependencies:** Phase 3, `TECHNOLOGY_EVALUATION.md` Area C (retrieval evaluation).
- **Modules:** `C1` (schema explorer), `C3`, `C5`, `C6`, `C15`, `C16`.
- **Expected Inputs and Outputs:**
  - *Inputs:* `connectionId`, `SecurityContext`, NL question terms, manual refresh / drift invalidation signals.
  - *Outputs:* Canonical `SchemaGraph`, minimal FK-expanded `SchemaSlice` (comments marked untrusted), schema explorer DTOs.
- **Deliverables:** Dialect introspection queries in `C15`/`C16`, canonical normalizer, pluggable retrieval interface in `C6`, single-flight refresh lock, drift invalidation hook.
- **Acceptance Criteria:** Accurate metadata extraction for both Oracle (with system-schema filtering) and PostgreSQL (respecting privilege visibility); zero confidential row data read or cached; single-flight coalescing verified under concurrent requests.
- **Security Requirements:** Least-privilege catalog queries (`ALL_*` on Oracle, privilege-filtered `pg_catalog` on PG), strict `(workspaceId, connectionId)` index partitioning, untrusted tagging of catalog comments.
- **Testing Requirements:** Oracle & PG introspection integration tests, cross-tenant metadata isolation tests, concurrent single-flight refresh tests, schema-linking benchmark evaluation (`>= 90%` target).
- **Definition of Done:** Schema discovery and retrieval baseline pass functional, isolation, and benchmark checks.

---

## Phase 5: Natural-Language Understanding and SQL Generation *(Web MVP + Phase 2 Correction)*

- **Objective:** Implement prompt/context management (`C9`), AI Gateway (`C7`), initial Provider Adapters (`C8`), and SQL Generation Engine (`C10`) with ambiguity clarification and single-connection session isolation (`SRS` FR-04, FR-07, FR-13, FR-15, `ADR-002`).
- **Scope:**
  - *Web MVP:* NL question submission, dialect-specific Oracle/PG SQL generation, plain-language explanation, clarification dialogue on ambiguous prompts, basic conversational follow-up strictly bound to active connection (`§4.5`), user-triggered regeneration with sanitized DB error summaries (`§5.4.1`).
  - *Phase 2 Web Enhancement:* Automated/assisted execution-guided SQL correction loop (`SRS` §2.2) and advanced multi-turn conversational analytics.
- **Dependencies:** Phase 4 (and Phase 9 for live Mode A/B credentials & reservations; can run against mocked/evaluation gateway in unit tests), `TECHNOLOGY_EVALUATION.md` Area A.
- **Modules:** `C1` (chat/query UI), `C3`, `C6`, `C7`, `C8`, `C9`, `C10`, `C20` (`Query Session`, `Generated Query`).
- **Expected Inputs and Outputs:**
  - *Inputs:* NL question, active `Query Session`, `connectionId`, `SchemaSlice`, optional sanitized error summary.
  - *Outputs:* Either structured clarification questions OR untrusted `CandidateSqlResponse` (`sql`, `explanation`) returned to `C3`.
- **Deliverables:** `Query Session` & `Generated Query` migrations (with clarification turn tracking), `C9` prompt builder + DB error sanitization filter (`§5.4.1`), `C10` orchestration, initial `C8` cloud provider adapters.
- **Acceptance Criteria:** Generates valid dialect-specific Oracle and PostgreSQL SQL candidates; detects ambiguity without guessing; switching connections starts an isolated session (`§4.5`); raw DB errors and DB credentials never enter prompts.
- **Security Requirements:** Untrusted-data delimiting for NL text, schema comments, and sanitized DB errors; strict prohibition against `C10` approving or executing SQL.
- **Testing Requirements:** Prompt-injection & indirect-injection tests, DB error redaction unit tests, connection-switch isolation tests, ambiguous-prompt clarification tests, generation accuracy eval (`>= 85%` target).
- **Definition of Done:** NL-to-SQL generation, clarification, session isolation, and error-sanitization tests pass.

---

## Phase 6: SQL Parsing and Deterministic Governance *(Web MVP)*

- **Objective:** Implement dialect-aware recursive AST parsing (`C11`) and the deterministic SQL Policy Engine (`C12`) independent of AI (`SRS` FR-08, FR-11, `ADR-003`).
- **Scope:**
  - *Web MVP:* Full recursive AST parsing (CTEs, subqueries, expressions, functions) for Oracle and PostgreSQL; M-5 dialect edge-case handling (`$$...$$`, `q'[...]'`, JSONB `?`/`?|`/`?&`, `(+)`, `search_path`, `CURRENT_SCHEMA`/synonyms); single-statement enforcement; schema object validation; deterministic blocking of DDL, admin SQL, writable CTEs, `SELECT INTO`, `MERGE`, `FOR UPDATE`, dangerous functions, and non-allowlisted catalogs; missing/tautological `WHERE` detection; `SELECT` row caps & anomalous predicate checks; pre-preview canonicalization.
- **Dependencies:** Phase 4 (`C6` metadata), `TECHNOLOGY_EVALUATION.md` Area B (SQL parser selection).
- **Modules:** `C3`, `C6`, `C11`, `C12`, `C20`.
- **Expected Inputs and Outputs:**
  - *Inputs:* Untrusted SQL string (AI-generated or user-edited), dialect, `SchemaGraph` (`C6`), connection policies (`C5`).
  - *Outputs:* `ValidationResult` (`TypedAst`, frozen canonical SQL, `astHash`) and `PolicyDecision` (`ALLOW` / `ALLOW_WITH_WARNING` / `DENY`, warnings, guardrails), plus rejection audit logs.
- **Deliverables:** `C11` AST parser & recursive walker, `C12` deterministic policy engine & configurable catalog/function allowlists, pre-preview SQL finalizer.
- **Acceptance Criteria:** **`100%` of prohibited-operation and adversarial bypass tests blocked (`SRS` §10)**; zero regex-only security paths; edits trigger fresh `C11`+`C12` validation.
- **Security Requirements:** Strict fail-closed parsing, recursive full-AST inspection, autonomous-transaction UDF protection via function allowlist/denylist, zero AI dependency.
- **Testing Requirements:** Adversarial corpus (`200+` cases: writable CTEs, stacked queries, `SELECT INTO`, `MERGE`, `FOR UPDATE`, dangerous functions, system catalogs, dialect edge cases, missing `WHERE` writes, tautological predicates).
- **Definition of Done:** `100%` security test pass rate verified; zero false-negative bypasses; static analysis clean.

---

## Phase 7: SQL Approval and Controlled Execution *(Web MVP)*

- **Objective:** Implement human-in-the-loop SQL preview, immutable approval binding, atomic execution claiming, independent pre-execution revalidation, read-only/write transaction control, and audit logging (`SRS` FR-09, FR-10, FR-11, FR-14, `ADR-003`).
- **Scope:**
  - *Web MVP:* SQL preview with operation type, referenced tables, risk warnings, and bounded best-effort write impact estimate (`PLAN_TABLE` fallback on Oracle); inline SQL editing with immediate approval invalidation; atomic `APPROVED` → `EXECUTING` → `CONSUMED` transitions; immediate pre-execution `C11`+`C12` revalidation; `BEGIN READ ONLY` / clean-tx `SET TRANSACTION READ ONLY` (`ORA-01453` prevention) for `SELECT`; `autocommit = false` + pre-commit affected-row threshold rollback for writes; server-side cancellation on timeout; `INDETERMINATE` commit handling; dirty connection eviction; immutable `Audit Event` persistence.
- **Dependencies:** Phases 3, 4, 6.
- **Modules:** `C1` (preview/edit/approval UI), `C3`, `C5`, `C6`, `C11`, `C12`, `C13`, `C14`, `C15`, `C16`, `C20`, `C21`.
- **Expected Inputs and Outputs:**
  - *Inputs:* Policy-compliant preview SQL, human approve/reject/edit actions, execution request (`approvalId`, `idempotencyKey`).
  - *Outputs:* Bound `SQL Approval` records, `Execution Record` outcomes (`SUCCEEDED`, `ROLLED_BACK`, `FAILED`, `TIMED_OUT`, `INDETERMINATE`), bounded raw rows to `C17`, immutable audit trail.
- **Deliverables:** `SQL Approval`, `Execution Record`, `Audit Event` migrations; `C13` Approval Manager; `C14` Execution Engine; `C20` Audit Service; UI preview/approval workflow.
- **Acceptance Criteria:** Unapproved, expired, edited, config-drifted, replayed, or cross-tenant approvals fail deterministically; `SELECT` runs read-only; writes exceeding affected-row caps roll back prior to commit; `INDETERMINATE` commits never retry automatically.
- **Security Requirements:** Byte-for-byte preview-to-execution SQL equality, `connectionConfigVersion` & target fingerprint binding, TOCTOU pre-execution revalidation, single-use atomic consumption, no AI self-approval.
- **Testing Requirements:** Approval tampering/expiry/replay tests, SQL-edit invalidation tests, config-change invalidation tests, concurrent double-click execution race tests, Oracle `ORA-01453` & PG `25P02` transaction tests, pre-commit rollback & `INDETERMINATE` eviction tests.
- **Definition of Done:** All approval, execution, rollback, and security integration tests pass on both Oracle and PostgreSQL sandboxes.

---

## Phase 8: Results, Pagination, Charts, and Export *(Web MVP + Phase 2 Analytics)*

- **Objective:** Deliver safe tabular result normalization, transient owner-scoped buffered pagination/sorting/filtering, secure CSV/JSON exports, and Phase 2 interactive visualizations (`SRS` FR-12).
- **Scope:**
  - *Web MVP:* Type normalization (`NULL` vs `''`, dates, decimals, LOBs), transient TTL-bound result buffers (`workspaceId`, `userId`, `executionId`) with **zero silent SQL re-execution**, sorting/filtering/pagination over bounded buffer, truncation/partial-result warnings, authorized `CSV`/`JSON` exports with size limits and **CSV formula-injection neutralization** (`=`, `+`, `-`, `@`, `\t`, `\r`), `Query Result Metadata` persistence.
  - *Phase 2 Web Enhancement:* `C18` (`Visualization and Analytics`) interactive chart recommendations, bar/line/pie/KPI views, table/chart switching (`SRS` §2.2).
- **Dependencies:** Phase 7.
- **Modules:** `C1` (data grid, export UI, Phase 2 charts), `C3`, `C17`, `C18` (Phase 2), `C20`.
- **Expected Inputs and Outputs:**
  - *Inputs:* Bounded raw rows (`C14`), execution metadata, `SecurityContext`, page/sort/filter/export/chart requests.
  - *Outputs:* Paginated JSON table pages, sanitized `CSV`/`JSON` export streams, `Query Result Metadata`, Phase 2 `ChartSpecDto`.
- **Deliverables:** `C17` result normalizer & transient buffer service, CSV injection sanitizer, export endpoints, `Query Result Metadata` migration, UI paginated grid (Phase 1) + `C18` charting module (Phase 2).
- **Acceptance Criteria:** Tables paginate, sort, and filter smoothly without re-querying the DB; expired/unauthorized buffer access returns `410`/`403`; CSV cells starting with `=`, `+`, `-`, `@` are neutralized; confidential row data is never stored long-term.
- **Security Requirements:** Owner-scoped buffer authorization, export RBAC/size caps, safe MIME/`Content-Disposition` headers, CSV formula-injection protection.
- **Testing Requirements:** Type normalization tests (Oracle `''`/dates/CLOBs vs PG `''`/JSONB/arrays), buffer expiry & cross-tenant access negative tests, CSV formula-injection security tests, no-re-execution verification tests, Phase 2 chart-rendering tests.
- **Definition of Done:** All Phase 1 result/export tests pass; Phase 2 chart tests pass prior to Phase 2 release.

---

## Phase 9: Usage Credits, BYOK, and Provider Management *(Web MVP + Phase 2 Catalogue)*

- **Objective:** Implement Mode A (`QueryMind API` with atomic one-time trial credits & anti-abuse), Mode B (`BYOK` with AEAD+AAD isolation), Model Catalogue tiers, and usage/quota dashboards (`SRS` FR-05, FR-06, FR-16, `ADR-002`, `ADR-007`).
- **Scope:**
  - *Web MVP:* Server-side `Usage Ledger`, one-time trial eligibility & anti-abuse checks (`UNDER EVALUATION`), atomic pre-inference credit reservation (`reservationId` + `idempotencyKey`), idempotent settlement/refund (post-validation per `N-1`), hard `QUOTA_EXHAUSTED` stop (zero silent fallback), encrypted BYOK key configuration/rotation/revocation/probe, basic model selection, user usage dashboard, admin quota/rate-limit controls.
  - *Phase 2 Web Enhancement:* Dynamic Online Model Catalogue refresh (`SRS` FR-06), Model Performance Comparison views, advanced usage analytics.
- **Dependencies:** Phases 2, 5, 6 (validation outcome for settlement policy).
- **Modules:** `C1` (AI settings & usage dashboard), `C2`, `C3`, `C7`, `C8`, `C19`, `C20`, `C21`.
- **Expected Inputs and Outputs:**
  - *Inputs:* BYOK key DTOs, mode selection, `idempotencyKey`, inference token usage, AST/policy validation outcome, admin quota rules.
  - *Outputs:* `ReservationResult`, immutable `Usage Ledger` transitions, encrypted `Provider Configuration`, usage dashboard metrics, quota/audit events.
- **Deliverables:** `Provider Configuration`, `Model Configuration`, `Usage Ledger` migrations; `C19` atomic reservation/settlement/reaper service; BYOK AEAD+AAD service; UI mode switcher & quota dashboard; Phase 2 catalogue sync.
- **Acceptance Criteria:** Concurrent requests cannot bypass one-time trial credits; retries never double-charge; exhausted users get `QUOTA_EXHAUSTED` and can switch to BYOK without silent platform charges; BYOK keys never appear in responses or logs.
- **Security Requirements:** AEAD + `(workspaceId, userId, providerConfigId)` AAD, immediate secret cache eviction on update/delete, server-side authoritative ledger, duplicate-grant anti-abuse checks.
- **Testing Requirements:** Concurrent trial credit race tests, idempotency retry tests, unbilled-error refund tests, rejected-SQL policy settlement tests, exhausted-trial non-fallback security tests, BYOK cross-tenant isolation & secret-redaction tests.
- **Definition of Done:** All trial accounting, concurrency, and BYOK security tests pass.

---

## Phase 10: Testing, Security Validation, and Web MVP Deployment *(Web MVP Release Gate)*

- **Objective:** Execute full end-to-end integration, security penetration, performance, and reliability validation across Web MVP (`SRS` §9, §13) and deploy the hardened cloud-hosted Web MVP (`ADR-005`).
- **Scope:**
  - *Web MVP:* End-to-end Oracle & PostgreSQL workflows, full security regression suite, container/cloud deployment (`UNDER EVALUATION`), TLS/secret-vault integration, SSRF egress policies, monitoring/alerting (`C21`), privacy disclosure verification.
  - *Excluded:* Phase 2 RAG/charts and Phase 3 Desktop binaries.
- **Dependencies:** Phases 1–9, `TECHNOLOGY_EVALUATION.md` Area D deployment infrastructure selection.
- **Modules:** All Web MVP modules (`C1`–`C17`, `C19`–`C21`).
- **Expected Inputs and Outputs:**
  - *Inputs:* Integrated Web MVP build, deployment IaC/configs (`UNDER EVALUATION`), security/E2E test suites.
  - *Outputs:* Signed-off security/QA report, live staging/production Web MVP deployment, operational runbooks & alerts.
- **Deliverables:** E2E test suite (Oracle + PG), OWASP/SQL/SSRF/prompt-injection security test report, deployment manifests, observability dashboards.
- **Acceptance Criteria:** All 16 Web MVP Acceptance Criteria in `SRS` §13 verified passing; `100%` prohibited-operation tests blocked; zero critical/high open security defects.
- **Security Requirements:** External vault/KMS key management, private subnet/egress firewalling, WAF/rate-limiting, secret-free container images, log redaction verification.
- **Testing Requirements:** Full regression suite (`SRS` §9), load/concurrency tests (pool caps, single-flight schema refresh, atomic credit reservations), chaos tests (DB timeout, AI timeout, lost commit ack `INDETERMINATE`).
- **Definition of Done:** Project owner verifies `SRS` §13 checklist and approves staging-to-production Web MVP launch.

---

## Phase 11: Windows and macOS Desktop Expansion *(Phase 3 Release)*

- **Objective:** Package the shared frontend (`C1`) and `Desktop Local Core` for Windows and macOS, introducing native OS credential storage, native local Oracle/PostgreSQL connectivity, Local AI runtime integration (`Mode C`), and offline-capable workflows (`SRS` §2.3, FR-02, FR-05, NFR-02, NFR-06, `ADR-005`).
- **Scope:**
  - *Desktop Phase:* Desktop shell (`UNDER EVALUATION`), `Desktop Local Core` IPC/API, Windows Credential Manager / macOS Keychain integration (zero automatic cloud sync for BYOK/local DB keys), native local DB connector, Local AI runtime adapter + hardware RAM/VRAM pre-flight checks (`§12.1`), local encrypted history/audit persistence, offline OS identity separation + opt-in reconnect sync (`§11.1.1`), mandatory cloud routing for `QueryMind API`.
- **Dependencies:** Phase 10 (stable Web MVP contracts), `TECHNOLOGY_EVALUATION.md` Area F (desktop framework & local AI runtime benchmarks).
- **Modules:** Shared `C1` + `Desktop Local Core` (`C3`–`C6`, `C9`–`C17`, `C20`) + native OS credential/DB/Local AI adapters.
- **Expected Inputs and Outputs:**
  - *Inputs:* Desktop packaging config, local DB connections, local AI models/runtimes, optional online `CloudAPI` credentials.
  - *Outputs:* Signed Windows and macOS installers, offline local query execution & encrypted audit logs, cloud-routed `QueryMind API` requests (when online).
- **Deliverables:** Windows/macOS build pipeline, OS Keychain/Credential Manager adapter, Local AI runtime discovery & OOM/timeout handler (`§12.1`), local encrypted persistence, offline/online sync opt-in module.
- **Acceptance Criteria:** Local AI + local Oracle/PG run end-to-end with network disabled; packet capture confirms zero external packets in Local AI mode; `QueryMind API` routes strictly to `CloudAPI` with zero platform keys in desktop binaries; all 6 failure scenarios in `§12.1` handled cleanly.
- **Security Requirements:** Local-only BYOK default, explicit user consent before any Local-to-Cloud AI transition, clear separation of offline OS identity from cloud RBAC (`§11.1.1`), full AST/policy/approval enforcement inside `Desktop Local Core`.
- **Testing Requirements:** Windows & macOS integration tests, offline network-sniffer privacy tests, local OOM/missing-model/timeout fault injection tests, OS credential purge tests, cloud-sync opt-in tests.
- **Definition of Done:** Desktop release passes cross-OS functional, offline-privacy, and security verification suites.

---

## Phase 12: Research Evaluation and Publication Preparation *(Phase 2 / Research Track)*

- **Objective:** Build the isolated Benchmark and Evaluation Framework (`SRS` §2.4, §7 #14, §10, `LOGICAL_ARCHITECTURE.md` §5.3.1), execute rigorous empirical evaluations across models, retrieval strategies, and SQL parsers, and compile reproducible evidence for CSE project reporting and potential research publication.
- **Scope:**
  - *Phase 2 / Research:* Curated multi-dialect benchmark dataset, ephemeral Oracle/PG sandbox harness, automated accuracy/schema-linking/correction/latency/cost evaluation across cloud vs local models and keyword vs dense vs hybrid retrieval, statistical analysis, and research manuscript/artifact preparation.
- **Dependencies:** Phases 4, 5, 6 (and Phase 11 for cloud-vs-local model comparison).
- **Modules:** Benchmark and Evaluation Framework consuming `C6`, `C7`, `C9`, `C10`, `C11`, `C12`, `C21` against isolated sandboxes.
- **Expected Inputs and Outputs:**
  - *Inputs:* Curated/synthetic benchmark suites, candidate model/retrieval/parser manifests, isolated sandbox DBs, dedicated evaluation budgets.
  - *Outputs:* Reproducible benchmark datasets/scripts, empirical scorecards feeding Phase 2 Model Catalogue Tier 2, research paper drafts & thesis documentation.
- **Deliverables:** Evaluation harness, curated Oracle/PG benchmark suite, empirical comparison tables (`SRS` §10 metrics), publication-ready architectural & experimental analysis.
- **Acceptance Criteria:** All experiments reproducible from versioned manifests; zero access to live customer databases or customer secrets (`§5.3.1`); empirical results reported honestly without cherry-picking (`AGENTS.md` §10).
- **Security Requirements:** Strict sandbox & evaluation-credential isolation; zero customer PII/schemas/keys in benchmark datasets or published artifacts.
- **Testing Requirements:** Determinism/reproducibility checks on evaluation harness, sandbox reset verification between runs, audit verification confirming zero production network access.
- **Definition of Done:** All `TECHNOLOGY_EVALUATION.md` areas have recorded empirical evidence reports, Phase 2 Model Catalogue benchmark tier is populated from verified runs, and publication/project deliverables pass owner review.
