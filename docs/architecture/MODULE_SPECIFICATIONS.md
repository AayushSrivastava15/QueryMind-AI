# QueryMind AI: Module Specifications

**Project:** QueryMind AI  
**Document Status:** Proposed Module Contracts — Pending Implementation Benchmarking  
**Baseline Architecture:** [LOGICAL_ARCHITECTURE.md](./LOGICAL_ARCHITECTURE.md) (§3, §4, §5, §6, §8, §11)  
**Dependency Rule:** All inter-module dependencies form a strict **Directed Acyclic Graph (DAG)** matching Diagram 2 in `LOGICAL_ARCHITECTURE.md`. `C11` (Parser), `C12` (Policy), and `C13` (Approval) are independently orchestrated by `C3` (preview/edit) and `C14` (pre-execution revalidation) with zero circular couplings.

---

## 1. Module Dependency Overview (Acyclic Contract Rules)

- **Client Boundary:** `C1` communicates only with `C3` (Cloud Backend API in Phase 1–2; Desktop Local Core IPC/API in Phase 3).
- **Orchestration Hub:** `C3` orchestrates `C2`, `C4`, `C5`, `C6`, `C10`, `C11`, `C12`, `C13`, `C14`, `C17`, `C20`, and `C21`.
- **AI Isolation Firewall:** `C10` interacts only with `C6`, `C9`, and `C7` (`C7` delegates to `C19`, `C8`, `C21`). `C10` never calls `C11`–`C16` directly.
- **Execution Gate:** `C14` independently invokes `C5`, `C11`, `C12`, `C13`, `C6` (drift invalidation), `C15`/`C16`, `C17`, `C20`, and `C21`.
- **Adapter Isolation:** `C15` (Oracle) and `C16` (PostgreSQL) share a common interface (`ADR-004`) and never depend on each other or on AI modules.

---

## 2. Core Logical Modules (`C1`–`C21`)

### C1: Presentation Layer
- **Responsibilities:** Renders Web UI (Phase 1–2) and Desktop UI Shell (Phase 3); manages schema browser, connection management forms (structured fields only), single-connection NL chat sessions, SQL preview with operation/risk highlights, inline SQL editor, explicit approval actions, paginated/sorted/filtered tabular results, export triggers, Phase 2 chart views, and usage/quota views.
- **Boundaries:** Untrusted client tier. Never receives platform AI keys, never stores plaintext BYOK/DB passwords after submission, and performs advisory UI validation only.
- **Interfaces:** Consumes `C3` versioned REST/RPC (and Phase 3 local IPC) endpoints.
- **Inputs:** User interactions, session tokens, API response envelopes, SQL previews/warnings, bounded result pages, sanitized error codes.
- **Outputs:** Auth requests, connection DTOs, NL prompts, SQL edit events, explicit approval + idempotency submissions, export requests.
- **Dependencies:** `C3` (Application API).
- **Failure Behavior:** Renders clear loading, empty, error, clarification, quota-exhausted (`BYOK`/mode-switch prompt), and partial-result warnings without exposing raw internal exceptions.

### C2: Authentication and Authorization
- **Responsibilities:** Validates identity tokens/credentials (`IdP`/session store), resolves roles (`Application User`, `Database Connection Owner`, `Platform Administrator`, `Developer`), constructs verified `SecurityContext`, and enforces RBAC and `(workspaceId, userId)` ownership checks.
- **Boundaries:** Authoritative server-side gate (cloud-only for cloud auth/RBAC; Phase 3 offline mode relies strictly on locally verifiable OS/device identity per `LOGICAL_ARCHITECTURE.md` §11.1.1 and fails closed on cloud actions).
- **Interfaces:** `authenticate(credentialsOrToken) -> SecurityContext`; `authorizeResource(securityContext, resourceType, resourceId, action) -> Allow | Deny`.
- **Inputs:** Bearer/session tokens, OIDC assertions, target resource identifiers, requested operation.
- **Outputs:** Verified `SecurityContext` (`userId`, `workspaceId`, `roles`, `authMode`) or `401 Unauthorized` / `403 Forbidden`.
- **Dependencies:** External IdP / local session store, `C4` (Workspace membership lookup), `C20` (Auth audit events).
- **Failure Behavior:** Fails closed on expired, missing, tampered, or cross-tenant claims; logs redacted auth failure to `C20`.

### C3: Application API
- **Responsibilities:** Exposes versioned endpoints, validates request DTOs (types, sizes, formats, required fields), enforces API rate limits and payload caps, orchestrates request pipelines (`C10` → `C11` → `C12` → `C13` for preview/edit; `C14` → `C17` for execution), and maps internal domain exceptions to safe client error envelopes.
- **Boundaries:** Thin orchestration layer only. Contains zero SQL parsing, policy rules, AI prompt logic, or direct DB driver calls.
- **Interfaces:** Versioned endpoints for `/auth`, `/workspaces`, `/connections`, `/schema`, `/queries/generate`, `/queries/revalidate`, `/approvals`, `/executions`, `/results`, `/usage`, `/history`.
- **Inputs:** HTTP/IPC request DTOs, correlation IDs, `idempotencyKey` headers.
- **Outputs:** Normalized JSON envelopes, export streams, safe error payloads (`errorCode`, `message`, `traceId`).
- **Dependencies:** `C2`, `C4`, `C5`, `C6`, `C10`, `C11`, `C12`, `C13`, `C14`, `C17`, `C20`, `C21`.
- **Failure Behavior:** Rejects malformed input (`400`/`422`), rate-limit breaches (`429`), and internal faults (`500` redacted) while recording telemetry in `C21`.

### C4: User and Workspace Management
- **Responsibilities:** Manages user accounts, workspace lifecycle, membership bindings, workspace-level AI privacy/disclosure acknowledgements, and resource-deletion cascade coordination (`§10.1`).
- **Boundaries:** Enforces strict workspace ownership boundaries; defers unrestricted enterprise multi-tenant SaaS org-admin billing hierarchies beyond MVP (`SRS` §2.5).
- **Interfaces:** `getWorkspaceContext(userId, workspaceId)`; `deleteWorkspace(securityContext, workspaceId)`.
- **Inputs:** Identity profile, workspace creation/update/delete requests, admin policy settings.
- **Outputs:** `WorkspaceProfile`, membership authorization claims, deletion cascade signals.
- **Dependencies:** Operational persistence store, `C20` (audit events).
- **Failure Behavior:** Denies cross-workspace enumeration; workspace deletion purges deletable resources/secrets while preserving immutable `C20` audit logs (`§10.1`).

### C5: Database Connection Management
- **Responsibilities:** Manages Oracle and PostgreSQL connection profiles using **structured discrete fields only** (host, port, service/SID or DB name, TLS/SSL mode, `search_path` — prohibiting raw TNS descriptors or multi-host strings); enforces Web MVP outbound SSRF/egress protections (loopback/link-local/metadata blocking, policy-driven CIDR allowlisting, DNS validation + connect-time IP pinning, allowed ports/protocols); encrypts/decrypts credentials via AEAD envelope encryption with `(workspaceId, userId, connectionId)` AAD; tracks `connectionConfigVersion` and deterministic target fingerprint; triggers approval invalidation in `C13` on config/credential changes; manages isolated pool creation, global pool ceilings, rotation/eviction, and deletion purging.
- **Boundaries:** Never returns decrypted secrets or connection strings in API responses, logs, or AI prompts; never connects to disallowed egress targets.
- **Interfaces:** `createOrUpdateConnection(ctx, structuredDto)`; `testConnection(ctx, connectionId)`; `getAuthorizedDescriptor(ctx, connectionId) -> ConnectionDescriptor`; `deleteConnection(ctx, connectionId)`.
- **Inputs:** Structured connection DTOs, `SecurityContext`, deployment SSRF egress policy.
- **Outputs:** Persisted encrypted connection profile, `connectionConfigVersion`, target fingerprint, connectivity status, authorized descriptor for `C6`/`C14`/`C15`/`C16`, pool/secret cache eviction signals.
- **Dependencies:** `C13` (invalidation on config change), `C15` (Oracle connectivity probe/pool), `C16` (PostgreSQL connectivity probe/pool), `C20` (audit events), Secret Management boundary.
- **Failure Behavior:** Rejects SSRF-violating hosts before socket dial; marks unreachable DBs `DEGRADED`/`UNAVAILABLE` without leaking credentials; immediately drains pools and evicts secrets on rotation/deletion.

### C6: Database Metadata and Schema Intelligence
- **Responsibilities:** Discovers accessible schemas, tables, columns, data types, PKs, FKs, indexes, views, Oracle materialized views & cycle-guarded synonyms, PG enums, and table/column comments (`SRS` FR-03); normalizes catalogs into a canonical Logical Schema Graph; maintains pluggable schema retrieval indexes (`ADR-006`, `UNDER EVALUATION`); retrieves minimal FK-expanded schema slices; enforces single-flight refresh protection (coalescing concurrent refreshes per connection) and TTL/schema-drift invalidation.
- **Boundaries:** Operates strictly on schema metadata—never reads or caches table row data; marks catalog comments as untrusted data; partitions indexes strictly by `(workspaceId, connectionId)`.
- **Interfaces:** `refreshSchema(ctx, connectionId, force)`; `getSchemaSnapshot(ctx, connectionId)`; `retrieveSchemaSlice(ctx, connectionId, question, tokenBudget)`; `invalidateOnDrift(connectionId)`.
- **Inputs:** `SecurityContext`, `ConnectionDescriptor` (`C5`), adapter introspection records (`C15`/`C16`), NL query terms, drift signals (`C14`).
- **Outputs:** Canonical `SchemaGraph` (tagged with `schemaVersion`), ranked minimal `SchemaSlice` (tables, columns, join keys, untrusted-tagged comments).
- **Dependencies:** `C5`, `C15`, `C16`.
- **Failure Behavior:** Coalesces concurrent refreshes via single-flight lock; falls back safely or returns `SCHEMA_UNAVAILABLE` if catalog query fails; never serves stale metadata across connections.

### C7: AI Gateway
- **Responsibilities:** Single provider-independent control plane for AI inference (`ADR-002`). Resolves usage mode (`QueryMind API`, `BYOK`, Phase 3 `Local AI`); enforces Model Catalogue eligibility (`provider-published`, `benchmark`, `live metrics` tiers); coordinates atomic trial credit holds/settlement (`C19`) for Mode A; injects transiently decrypted BYOK keys (AEAD+AAD wrapped in Cloud, OS Keychain in Desktop) for Mode B; enforces explicit user consent before any Local-to-Cloud mode transition; enforces per-request timeouts; normalizes errors (`PROVIDER_ERROR`, `QUOTA_ERROR`, `LOCAL_RUNTIME_ERROR`, `APPLICATION_ERROR`).
- **Boundaries:** Never generates prompts (`C9`), parses SQL (`C11`), executes SQL (`C14`), or exposes platform/BYOK keys. Never silently falls back from exhausted trial credits to platform billing or from Local AI to Cloud AI.
- **Interfaces:** `invokeInference(ctx, normalizedRequest, modeConfig, idempotencyKey) -> NormalizedAiResponse`; `listAvailableModels(ctx)`.
- **Inputs:** Normalized inference request (`C10`), mode/model selection, `SecurityContext`, `idempotencyKey`.
- **Outputs:** Structured AI response (`sql`, `explanation`, `needsClarification`, `clarificationQuestions`, token metrics) or categorized error; settlement trigger to `C19` (post-validation when applicable per `N-1`).
- **Dependencies:** `C8` (Provider Adapter Layer), `C19` (Trial Credit & Usage Management), `C21` (Observability), Secret boundary.
- **Failure Behavior:** Releases `C19` credit hold on unbilled provider errors/timeouts; returns normalized error taxonomy; never retries silently into paid fallback.

### C8: Provider Adapter Layer
- **Responsibilities:** Stateless wire-protocol translation for external cloud AI providers (Phase 1+) and local inference runtimes (Phase 3 Desktop Local Core). Handles provider auth headers, request/response schema mapping, model-catalogue metadata sync, and vendor/runtime error mapping (including Phase 3 local hardware/OOM/missing-model errors).
- **Boundaries:** Stateless transport only—never persists keys, tracks quotas, or builds SQL prompts.
- **Interfaces:** `executeCompletion(adapterConfig, ephemeralApiKeyOrEndpoint, normalizedRequest) -> RawNormalizedResponse`; `probeConnectivity(adapterConfig, key)`; `discoverLocalModels()` (Phase 3 only).
- **Inputs:** Provider-agnostic request, transiently decrypted key or local runtime endpoint.
- **Outputs:** Normalized completion payload, token counts, vendor latency, categorized transport error.
- **Dependencies:** External Cloud AI APIs or Phase 3 Local AI Runtime.
- **Failure Behavior:** Maps timeouts, 401/403 key errors, 429 rate limits, 5xx errors, and local OOM/missing-model faults into `C7`'s deterministic error taxonomy without logging secrets.

### C9: Prompt and Context Management
- **Responsibilities:** Constructs dialect-specific (`Oracle` vs `PostgreSQL`) structured-output prompts; isolates untrusted inputs (user NL question, DB schema comments, sanitized error summaries) from system instructions; enforces single-connection `Query Session` isolation (`§4.5`); manages model context/token budgets by trimming older turns/low-priority schema fields; enforces the **mandatory DB error sanitization gate (`§5.4.1`)** stripping row literals, infrastructure IPs/hosts/paths, and usernames before any error enters prompt construction.
- **Boundaries:** Never embeds DB credentials, raw unsanitized DB errors, cross-connection history, or table row data into prompts.
- **Interfaces:** `buildGenerationPrompt(sessionContext, schemaSlice, dialect, question, modelLimit, sanitizedErrorSummary?) -> PromptPayload`; `sanitizeDatabaseError(rawAdapterError, authorizedSchema) -> SanitizedErrorSummary`.
- **Inputs:** Single-connection turn history, minimized `SchemaSlice` (`C6`), target dialect, NL question, optional raw execution error.
- **Outputs:** Token-budgeted structured `PromptPayload`, sanitized `SanitizedErrorSummary`.
- **Dependencies:** None (pure domain/context service invoked by `C10`).
- **Failure Behavior:** Truncates untrusted metadata/history cleanly within token budgets; fails closed with `CONTEXT_BUDGET_EXCEEDED` if minimal required schema exceeds model window.

### C10: SQL Generation Engine
- **Responsibilities:** Orchestrates NL-to-SQL generation (`SRS` FR-04, FR-07, FR-15): validates session-to-connection binding, requests schema slice (`C6`), builds prompt via `C9` (sanitizing any error context for regeneration/Phase 2 correction), invokes `C7`, parses structured AI output, surfaces clarification prompts (`needsClarification`) instead of guessing on ambiguous questions, and returns untrusted candidate SQL + explanation to `C3`.
- **Boundaries:** Strictly untrusted output producer. Cannot invoke `C11`–`C16` to self-approve or execute SQL.
- **Interfaces:** `generateSqlOrClarification(ctx, querySessionId, connectionId, question, aiConfig, idempotencyKey, errorRef?) -> CandidateResult`.
- **Inputs:** NL question, active `Query Session`, `connectionId`, AI mode/model choice, optional sanitized error reference.
- **Outputs:** Either `ClarificationResponse` OR untrusted `CandidateSqlResponse` (`sql`, `explanation`, `reservationId`, `modelUsed`) returned to `C3`.
- **Dependencies:** `C6`, `C7`, `C9`.
- **Failure Behavior:** Rejects non-JSON / unparseable AI outputs (`INVALID_OUTPUT`) and propagates categorized `C7` quota/provider errors cleanly without emitting unvalidated SQL for execution.

### C11: SQL Parsing and Validation
- **Responsibilities:** Parses AI-generated or user-edited SQL using a dialect-aware AST parser (`UNDER EVALUATION`, never regex-only); performs **mandatory recursive full-AST traversal** across CTEs, subqueries, set operations, expressions, and functions; enforces single-statement syntax, dialect identifier lengths (PG 63 bytes; Oracle 30/128 bytes), and dialect edge cases (`$$...$$`, `q'[...]'`, JSONB `?`/`?|`/`?&` vs binds, Oracle `(+)`, `search_path`, `CURRENT_SCHEMA`/synonyms); verifies referenced tables/views/columns against `C6` authorized schema metadata; performs all deterministic canonicalization/row-limit normalization **before preview** so previewed SQL == executed SQL.
- **Boundaries:** Deterministic, stateless, fail-closed. Invoked independently by `C3` (preview/edit) and `C14` (pre-execution). Never uses AI; never rewrites SQL post-approval.
- **Interfaces:** `parseAndValidate(rawSql, dialect, schemaSnapshot) -> ValidationResult(VALID | REJECTED, typedAst, canonicalSql, astHash, referencedObjects, nestedConstructs, errors)`.
- **Inputs:** Raw SQL string, target dialect (`Oracle` | `PostgreSQL`), `SchemaGraph` (`C6`).
- **Outputs:** Validated `TypedAst`, frozen canonical SQL, AST structural hash, complete list of nested statements/functions/objects, or structured rejection reasons.
- **Dependencies:** `C6` (object/column/synonym verification).
- **Failure Behavior:** Fails closed on any syntax error, stacked statement, anonymous procedural block, or ambiguous unqualified identifier.

### C12: Deterministic SQL Policy Engine
- **Responsibilities:** Independently evaluates `TypedAst` against connection/workspace policies (`C5`): allows only `SELECT`, `INSERT`, `UPDATE`, `DELETE` within permitted operation flags; unconditionally rejects DDL, admin SQL, **writable CTEs**, **`SELECT INTO`**, **`MERGE`**, and **`SELECT ... FOR UPDATE`**; blocks dangerous built-in/host-access/dynamic-SQL/autonomous-tx functions across all nested expressions via deterministic allowlist/denylist rules; restricts system catalogs via explicit allowlist; detects missing/tautological `WHERE` predicates on writes and anomalous predicates on `SELECT`; attaches execution guardrails (timeout, driver fetch cap, pre-commit affected-row threshold, `READ ONLY` tx flag for `SELECT`).
- **Boundaries:** 100% deterministic and independent of AI confidence or `C11`/`C13` internals.
- **Interfaces:** `evaluatePolicy(typedAst, nestedConstructs, connectionPolicy, userRoles, dialect) -> PolicyDecision(ALLOW | ALLOW_WITH_WARNING | DENY, riskLevel, warnings, guardrails)`.
- **Inputs:** `TypedAst` (`C11`), connection operation policy & thresholds (`C5`), user RBAC claims, dialect.
- **Outputs:** Deterministic policy verdict, risk flags, safety warnings, execution guardrails; logs policy rejections to `C20`.
- **Dependencies:** `C5` (read connection policies/limits), `C20` (audit policy blocks).
- **Failure Behavior:** Always denies on uncertain policy state, disallowed nested construct, or missing permissions.

### C13: SQL Approval Management
- **Responsibilities:** Manages human-in-the-loop approval records (`SRS` FR-09) as an independent governance store. Binds `PENDING_APPROVAL` challenges to exact byte-for-byte previewed SQL, AST hash, `connectionId`, `connectionConfigVersion`, target fingerprint, `workspaceId`, `userId`, policy snapshot, and TTL. Transitions state across `PENDING_APPROVAL` → `APPROVED` → `EXECUTING` → `CONSUMED` (terminal), or `REJECTED` / `INVALIDATED` / `EXPIRED`. Immediately invalidates approvals on SQL edit, connection config change (`C5`), or connection switch (`§4.5`). Enforces atomic CAS claim (`APPROVED` → `EXECUTING`) and single-use replay protection.
- **Boundaries:** AI (`C10`) and parser (`C11`) cannot grant or trigger approvals. Only an authenticated matching human owner can transition `PENDING_APPROVAL` → `APPROVED`.
- **Interfaces:** `createPendingApproval(ctx, validatedPreviewArtifact) -> ApprovalChallenge`; `submitHumanDecision(ctx, approvalId, APPROVE | REJECT)`; `invalidateByEditOrConfigChange(scope)`; `atomicClaimForExecution(ctx, approvalId, idempotencyKey, expectedSqlHash, activeConfigVersion) -> ClaimResult`.
- **Inputs:** Validated SQL preview snapshot (`C3`), human approval/rejection commands, config-change/edit invalidation triggers (`C3`, `C5`), execution claim requests (`C14`).
- **Outputs:** Bound `ApprovalRecord`, single-use claim confirmation or replay/expiry/mismatch rejection; audit transitions to `C20`.
- **Dependencies:** `C20` (audit logging), persistent operational store.
- **Failure Behavior:** Rejects expired, tampered, config-drifted, cross-connection, or already-claimed approvals (`409 Conflict` / `403 Forbidden`) and audits security violations.

### C14: SQL Execution Engine
- **Responsibilities:** *(Incorporates SRS §7 Transaction Manager.)* Orchestrates approved SQL execution (`SRS` FR-10, FR-11): verifies user authorization and active `connectionConfigVersion`/`targetFingerprint` (`C5`); atomically claims `ApprovalRecord` (`APPROVED` → `EXECUTING`) with `idempotencyKey` (`C13`); triggers **mandatory independent pre-execution AST re-parse (`C11`) and policy re-check (`C12`)** verifying byte-for-byte equality; acquires isolated pooled DB session (`C15`/`C16`); runs `SELECT` inside DB-enforced read-only transactions (`BEGIN READ ONLY` / clean-tx `SET TRANSACTION READ ONLY`) with driver fetch caps (`maxRows + 1`); runs writes with `autocommit = false` and verifies driver affected-row count **before `COMMIT`** (rolling back if exceeded); handles server-side query cancellation on timeout; records `INDETERMINATE` (no auto-retry) on lost commit ack; forcibly evicts compromised physical connections on rollback/cancel/reset/`INDETERMINATE` failure; transitions approval to terminal `CONSUMED` and writes `Execution Record`; triggers `C6` drift invalidation on missing-object errors; forwards bounded raw results to `C17`.
- **Boundaries:** Refuses execution without atomic valid claim + matching `connectionConfigVersion` + passing pre-execution revalidation.
- **Interfaces:** `executeApprovedQuery(ctx, approvalId, idempotencyKey) -> ExecutionOutcome`; `estimateWriteImpact(ctx, validatedAst, connectionId) -> ImpactEstimate`.
- **Inputs:** Approval ID, `idempotencyKey`, `SecurityContext`.
- **Outputs:** `ExecutionOutcome` (`SUCCEEDED`, `ROLLED_BACK`, `FAILED`, `TIMED_OUT`, `INDETERMINATE`), bounded raw result stream (`C17`), affected row count, sanitized error summary, audit events (`C20`), telemetry (`C21`).
- **Dependencies:** `C5`, `C6`, `C11`, `C12`, `C13`, `C15`, `C16`, `C17`, `C20`, `C21`.
- **Failure Behavior:** Rolls back failed/over-threshold writes; evicts dirty connections; never retries writes or `INDETERMINATE` commits automatically.

### C15: Oracle Database Adapter
- **Responsibilities:** Isolates all Oracle-specific driver behavior: TCPS/TLS & wallet handling, structured host/port/service connection construction (listener/SCAN redirect safeguards `UNDER EVALUATION`), tenant-isolated pooling & session reset, parameterized internal/introspection queries (`:name`), `ALL_*` catalog introspection with default system-schema filtering, `ALL_SYNONYMS`/`ALL_MVIEWS`/`ALL_TAB_COMMENTS`, 30/128-byte identifier rules, empty-string-as-`NULL` handling, clean transaction boundary prior to `SET TRANSACTION READ ONLY` (`ORA-01453` prevention), statement-level error rollback + explicit transaction `ROLLBACK`, `OCIBreak`/native cancellation, driver-level cursor fetch caps, `PLAN_TABLE` fallback for impact estimation, and `ORA-*` error normalization.
- **Boundaries:** Strictly isolated from PostgreSQL (`C16`). Never runs unvalidated dynamic SQL strings.
- **Interfaces:** Implements Common Database Connectivity Interface (`testConnectivity`, `introspectMetadata`, `estimateWriteImpact`, `executeInTransaction`, `cancelQuery`, `drainPool`).
- **Inputs:** Authorized Oracle `ConnectionDescriptor`, parameterized introspection queries or pre-validated Oracle SQL + execution guardrails.
- **Outputs:** Canonical metadata DTOs, bounded result rows/affected counts, normalized domain errors.
- **Dependencies:** Oracle database driver (`UNDER EVALUATION`), target Oracle database.
- **Failure Behavior:** Maps `ORA-*` codes to unified error classes; closes cursors in `finally` guards; triggers physical eviction signal to `C5`/`C14` if rollback/reset/cancel fails.

### C16: PostgreSQL Database Adapter
- **Responsibilities:** Isolates all PostgreSQL-specific driver behavior: SSL/TLS modes (`verify-full`), structured host/port/DB/`search_path` connection construction, tenant-isolated pooling & `DISCARD ALL` session reset, parameterized internal/introspection queries (`$1`), `pg_catalog`/`information_schema` introspection filtered by `has_schema_privilege`/`has_table_privilege`/`pg_table_is_visible`, `pg_type`/`pg_enum`/`pg_description`, 63-byte identifier limits, distinct `''` vs `NULL` preservation, `BEGIN READ ONLY` for `SELECT`, `autocommit = false` + `25P02` aborted-transaction handling, `PQcancel`/`pg_cancel_backend` out-of-band cancellation, driver cursor fetch caps (`maxRows + 1`), `EXPLAIN (FORMAT JSON)` impact estimation, and `SQLSTATE` error normalization.
- **Boundaries:** Strictly isolated from Oracle (`C15`).
- **Interfaces:** Implements the identical Common Database Connectivity Interface as `C15`.
- **Inputs:** Authorized PostgreSQL `ConnectionDescriptor`, parameterized introspection queries or pre-validated PG SQL + execution guardrails.
- **Outputs:** Canonical metadata DTOs, bounded result rows/affected counts, normalized domain errors.
- **Dependencies:** PostgreSQL database driver (`UNDER EVALUATION`), target PostgreSQL database.
- **Failure Behavior:** Rolls back `25P02` aborted transactions cleanly; evicts physical connection on `DISCARD ALL`/rollback/cancel failure.

### C17: Query Result Processing
- **Responsibilities:** Normalizes Oracle/PG types (dates, decimals, LOBs, `NULL` vs `''`, binary indicators) into safe JSON structures; stores bounded fetched result slices in **short-lived, owner-scoped transient buffers** keyed by `(workspaceId, userId, executionId)`; performs pagination, sorting, and filtering strictly over that bounded buffer (never silently re-executing SQL); enforces export authorization, row/byte size caps, safe JSON serialization, and **CSV formula-injection neutralization** (`=`, `+`, `-`, `@`, `\t`, `\r`); persists non-sensitive `Query Result Metadata` (`C20`/store); supplies normalized bounded slices to `C18`.
- **Boundaries:** Bounded memory/buffer TTL; never persists confidential full result rows long-term; never triggers DB re-execution on page/sort/filter changes.
- **Interfaces:** `processExecutionResult(ctx, executionId, rawBoundedRows, execMeta) -> PagedResultResponse`; `queryBufferedPage(ctx, executionId, page, sort, filter)`; `exportResult(ctx, executionId, format)`.
- **Inputs:** Raw bounded rows (`C14`), execution metadata, `SecurityContext`, page/sort/filter/export parameters.
- **Outputs:** Paginated tabular DTO, truncation warnings, sanitized `CSV`/`JSON` export streams, normalized slice for `C18`, `Query Result Metadata`.
- **Dependencies:** `C18` (Phase 2 chart slice consumer).
- **Failure Behavior:** Marks truncated/partial streams explicitly (`PARTIAL_RESULT`); denies unauthorized/expired buffer reads (`403`/`410`), instructing explicit new query submission if fresh data is needed.

### C18: Visualization and Analytics *(Phase 2 Activation)*
- **Responsibilities:** Inspects normalized column types and bounded tabular slices from `C17` to generate chart recommendations and declarative chart specifications (bar, line, pie, summary KPIs) supporting table/chart switching (`SRS` FR-12, §2.2).
- **Boundaries:** Operates strictly on already-authorized, bounded `C17` output; never reads raw DB results or triggers DB queries.
- **Interfaces:** `buildChartSpec(ctx, executionId, chartConfig) -> ChartSpecDto`.
- **Inputs:** Normalized `C17` result slice and metadata, chart configuration.
- **Outputs:** Declarative chart series/axis DTOs.
- **Dependencies:** `C17` (called via `C3` orchestration or `C17` projection pipeline).
- **Failure Behavior:** Falls back gracefully to tabular-only view if data types are unsuitable for charting.

### C19: Trial Credit and Usage Management
- **Responsibilities:** Maintains immutable `Usage Ledger` (`SRS` FR-16); enforces **one-time trial eligibility & anti-abuse controls** (`UNDER EVALUATION`: eligibility verification, unique grant constraint, idempotent grant issuance, admin abuse review); enforces **atomic pre-inference trial credit reservations** (`reservationId` + `idempotencyKey`) under per-user concurrency protection; executes **idempotent settlement** after validation/inference per policy (`N-1`), **idempotent release/refund** on unbilled provider failures, and configurable accounting for provider-billed but AST/policy-rejected SQL (`UNDER EVALUATION`); enforces server-side rate limits and hard `QUOTA_EXHAUSTED` stops (zero silent paid fallback); tracks BYOK token/latency metrics where reported.
- **Boundaries:** Server-side authoritative only (Cloud Backend for `QueryMind API`); never trusts client usage counters.
- **Interfaces:** `issueOneTimeTrialGrant(ctx, idempotencyKey)`; `reserveTrialCredit(ctx, idempotencyKey, estimatedUnits) -> ReservationResult`; `settleOrReleaseReservation(reservationId, idempotencyKey, usageMetrics, validationOutcome)`.
- **Inputs:** `SecurityContext`, `idempotencyKey`, `reservationId`, actual token metrics, provider/AST outcome, admin quota rules.
- **Outputs:** Reservation hold/denial, immutable ledger transitions (`RESERVED`/`SETTLED`/`RELEASED`/`EXPIRED`), grant/reversal audit events (`C20`), usage metrics.
- **Dependencies:** `C20` (audit logging), persistent ledger store.
- **Failure Behavior:** Fails closed (`QUOTA_EXHAUSTED` / `RATE_LIMITED`) on zero balance or lock conflict; prevents double-deduction on retries and orphaned un-reconciled holds via reservation TTL expiry.

### C20: Query History and Audit
- **Responsibilities:** Persists user/workspace query history (`SRS` FR-14), clarification exchanges (`Query Session` / `Generated Query`), approval transitions, execution outcomes, connection/model/usage metadata, and append-only security `Audit Event` records. Enforces **decoupled audit retention (`§10.1`)** (no cascading deletes on workspace/connection removal; retains non-sensitive event-time snapshots only) and strict secret/PII/row-data redaction.
- **Boundaries:** Append-only for `Audit Event`; strict `(workspaceId, userId)` read scoping; never stores plaintext passwords, API keys, raw DB error leaks, or bulk result rows.
- **Interfaces:** `recordAuditEvent(event)`; `queryHistory(ctx, filters)`; `querySecurityAudit(adminCtx, filters)`.
- **Inputs:** Structured domain events from `C2`, `C3`, `C4`, `C5`, `C11`, `C12`, `C13`, `C14`, `C19`.
- **Outputs:** Immutable audit records, scoped query history DTOs.
- **Dependencies:** Operational persistent store.
- **Failure Behavior:** Guarantees audit failure on security-critical paths (e.g., execution approval/claim) fails safely or triggers high-severity alert via `C21` rather than silently dropping security logs.

### C21: Monitoring and Observability
- **Responsibilities:** Aggregates structured redacted logs, end-to-end correlation traces, latency histograms (schema retrieval, AI inference, AST parse, DB execution), error counters, pool saturation metrics, and health checks (`SRS` NFR-03).
- **Boundaries:** Strictly redacts secrets, credentials, tokens, PII, and confidential query result payloads (`AGENTS.md` §9).
- **Interfaces:** Telemetry/logging sink APIs consumed cross-cuttingly by `C3`, `C7`, `C14`, and background workers.
- **Inputs:** Redacted metrics, trace spans, health probes.
- **Outputs:** Dashboards, alerts, operational SLA/benchmarking telemetry.
- **Dependencies:** External/platform observability sink.
- **Failure Behavior:** Non-blocking telemetry emission where appropriate so observability sink glitches do not corrupt DB transactions, while surfacing health probe failures.

---

## 3. Phase-Extended Logical Modules

### Desktop Local Core & Native Integration Layer *(Phase 3 Windows & macOS Desktop)*
- **Logical Mapping:** Packages shared `C1` UI with a local backend runtime executing `C3`–`C6`, `C9`–`C17`, and `C20` locally, plus native OS adapters extending `C5`/`C8`/`C15`/`C16`.
- **Additional Responsibilities:**
  - **OS Credential Bridge:** Reads/writes Desktop BYOK and local DB credentials exclusively in Windows Credential Manager / macOS Keychain (no automatic cloud sync).
  - **Local AI Runtime Adapter (`C8` extension):** Discovers local runtimes/models, runs pre-flight RAM/VRAM hardware checks (`§12.1`), enforces offline zero-external-transmission guarantees, and prohibits silent Local-to-Cloud fallback.
  - **Native Local DB Connector (`C15`/`C16` extension):** Connects to localhost/socket/local Oracle and PostgreSQL instances unavailable in Web MVP.
  - **Offline Identity & Encrypted Persistence:** Verifies local OS/device identity offline (explicitly marking cloud sessions, RBAC, and `QueryMind API` trial credits unavailable offline per `§11.1.1`) and persists offline history/audit in local encrypted storage with optional user-opt-in reconnect sync.
  - **Cloud Proxy Rule:** Always routes `QueryMind API` requests over HTTPS to Cloud `C3`/`C7`/`C19`—platform keys never reside in desktop binaries.

### Benchmark and Evaluation Framework *(Phase 2 / Research)*
- **Logical Mapping:** Isolated evaluation harness consuming `C6`, `C7`, `C9`, `C10`, `C11`, `C12`, and `C21` contracts against dedicated Oracle/PostgreSQL sandboxes (`LOGICAL_ARCHITECTURE.md` §5.3.1, `TECHNOLOGY_EVALUATION.md`).
- **Boundaries:** Strictly prohibited from accessing live customer production databases, customer DB credentials, or customer BYOK keys; runs solely on curated/synthetic benchmark datasets and dedicated evaluation budgets.
