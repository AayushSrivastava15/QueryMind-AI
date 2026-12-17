# QueryMind AI: Logical Architecture Specification

**Project:** QueryMind AI  
**Document ID:** QM-003.1  
**Baseline Requirements:** Software Requirements Specification (SRS) v1.1 (`Updated Draft, Pending Formal Approval`)  
**Status:** Proposed Logical Architecture — Pending Review  
**Technology Labeling Convention:** All architectural styles and unbenchmarked technology choices are explicitly tagged as `PROPOSED` or `UNDER EVALUATION` until formal benchmarking and approval (per `AGENTS.md` §4 and `SRS` §8, §12).

---

## 1. Architecture Overview

### 1.1 Product Purpose

QueryMind AI is a cross-platform natural-language database interaction platform targeting **Oracle** and **PostgreSQL** databases. It enables authenticated users to ask natural-language questions against authorized databases, inspect schema-aware generated SQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), review deterministic security validations and safety warnings, grant explicit approval bound to the exact SQL and execution context, and view executed query results as tables, visualizations, and conversational explanations.

### 1.2 Architectural Approach (`PROPOSED`: Modular Monolith)

A **Modular Monolith** is **PROPOSED** as the initial backend architecture for Phase 1 (Web MVP) and Phase 2 (Advanced Web Platform), explicitly subject to review and formal approval rather than being a finalized lock-in decision (consistent with `SRS` §7 and `AGENTS.md` §4).

Under this approach, the backend is deployed as a single cohesive runtime organized into strictly isolated internal modules communicating through explicit in-process interfaces and domain contracts:

1. **Edge and Identity Boundary:** Authentication, authorization, rate limiting, request validation, and API routing.
2. **Workspace and Connection Control:** User/workspace isolation, encrypted connection configuration, and database metadata orchestration.
3. **Probabilistic AI Subsystem:** Provider-independent AI Gateway, prompt/context assembly, schema retrieval, model catalogue management, and usage metering.
4. **Deterministic SQL Governance and Execution Subsystem:** Dialect-aware AST parsing, deterministic policy enforcement, cryptographic approval management, transaction control, and database adapters.
5. **Audit, Result, and Observability Subsystem:** Result normalization, tabular/chart formatting, immutable audit logging, query history, and telemetry.

### 1.3 Major Subsystems and Interaction Model

The defining architectural principle of QueryMind AI is a **strict trust and control separation** between probabilistic AI SQL generation and deterministic SQL governance:

- **AI Subsystem (Untrusted Producer):** Combines user intent, conversational context, and minimized schema context to propose candidate SQL statements and explanations. It has **no direct database execution capability** and **cannot approve its own outputs**.
- **Governance and Execution Subsystem (Deterministic Gatekeeper):** Treats every AI-generated or user-edited SQL statement as untrusted input. It parses SQL into an Abstract Syntax Tree (AST), enforces dialect-specific and operation-level security policies, requires explicit human approval bound to an immutable execution snapshot, revalidates immediately before execution, and executes only inside controlled, least-privilege database transactions.
- **Database and Credential Isolation:** Database credentials and platform-owned AI keys never leave secure backend boundaries; BYOK keys are encrypted and isolated per owner; desktop phase extensions reuse the shared frontend and core application contracts while introducing native local connectors and local AI runtimes.

### 1.4 Why This Architecture Fits QueryMind AI

- **Security First:** Enforcing AST validation, policy evaluation, approval binding, and execution inside one transactional trust boundary prevents unapproved or tampered SQL from reaching target databases without distributed consensus overhead.
- **Database Diversity:** Explicit Oracle and PostgreSQL adapters behind a clean capability abstraction isolate dialect, catalog, bind-parameter, pagination, and transaction differences.
- **Provider Replaceability:** An AI Gateway + Provider Adapter pattern supports QueryMind API (trial credits), BYOK, and future Phase 3 Local AI through a uniform contract.
- **Phase Continuity (Web to Desktop):** Keeping frontend presentation decoupled from backend orchestration via stable API contracts enables Phase 3 Windows and macOS desktop applications to reuse the same UI and workflows while swapping or augmenting local adapters.
- **Operational Simplicity:** Avoids premature microservice sprawl, network hops, and distributed transaction complexity while preserving clean module boundaries that can be extracted later if scale demands it.

> [!NOTE]
> **SRS v1.1 Alignment & Scope Clarifications**
>
> - **SRS Approval State:** `SRS.md` v1.1 is marked _Updated Draft, Pending Formal Approval_; this logical architecture aligns strictly with v1.1 and introduces no unapproved product scope.
> - **Workspace / Tenant Isolation vs. Multi-Tenant SaaS Administration:** `SRS` §2.5 excludes _unrestricted multi-tenant SaaS administration_ from the initial MVP, whereas `SRS` NFR-01 and `AGENTS.md` §2/§5 mandate user/workspace isolation and cross-tenant protection. This architecture reconciles both by enforcing strict workspace/user ownership boundaries at the data and API layers in Phase 1 while deferring full enterprise SaaS tenant-admin workflows (e.g., complex org billing, delegated org-wide RBAC hierarchies) beyond MVP.
> - **Results and Visualization Phasing:** `SRS` FR-12 lists tables, pagination, sorting, filtering, exports, and charts/visualization, while `SRS` §2.1 scopes Web MVP to tabular results and `SRS` §2.2 places interactive charts and analytics in Phase 2. Accordingly, **Query Result Processing** delivers Phase 1 tabular/pagination/sorting/filtering/export contracts, while **Visualization and Analytics** exposes chart-ready projection contracts that activate fully in Phase 2.
> - **Component Mapping:** The 21 components in Section 3.3 refine and unbundle the 15 logical components listed in `SRS` §7 without losing any `SRS` §7 capability; Phase 2/3 components (`Benchmark and Evaluation Framework`, `Desktop Native Integration Layer`) are explicitly mapped in the Section 3.3 traceability table.

---

## 2. System Context Diagram

Diagram 1 illustrates QueryMind AI's system boundary, distinguishing QueryMind-owned components (including the Phase 3 Desktop Local Core) from external and user-managed systems.

```mermaid
flowchart TB
    subgraph Users["End Users (External Actors)"]
        AppUser["Application User"]
        ConnOwner["Database Connection Owner"]
        PlatAdmin["Platform Administrator"]
    end

    subgraph QMSystem["QueryMind AI Owned System Boundary"]
        WebClient["QueryMind Web Application (Phase 1-2 Browser Client)"]
        DesktopClient["QueryMind Desktop UI (Phase 3 Shared Presentation Shell)"]
        DesktopCore["QueryMind Desktop Local Core (Phase 3 Local API, Governance & Adapters)"]
        Backend["QueryMind Backend (Modular Application Core)"]
        AppStore["Application Operational & Metadata Store"]
        SecretVault["Secret Management / Encryption Boundary (Cloud KMS / Phase 3 OS Keychain)"]
        ObsSink["Monitoring, Audit & Telemetry Sink"]
    end

    subgraph ExternalSystems["External & User-Managed Systems"]
        IdP["Authentication Service / Identity Provider"]
        CloudAI["External Cloud AI Providers (QueryMind-Managed & BYOK)"]
        LocalAI["Local AI Inference Runtime (Phase 3 Local Desktop Only)"]
        RemoteOracle["Remote Oracle Database (Network-Accessible)"]
        RemotePG["Remote PostgreSQL Database (Network-Accessible)"]
        LocalDB["Local Oracle / PostgreSQL (Phase 3 Desktop Only)"]
    end

    AppUser -->|"HTTPS / TLS"| WebClient
    ConnOwner -->|"HTTPS / TLS"| WebClient
    PlatAdmin -->|"HTTPS / TLS"| WebClient
    AppUser -.->|"Phase 3 Native UI"| DesktopClient

    WebClient -->|"Authenticated API Calls (HTTPS)"| Backend
    DesktopClient -.->|"Local IPC / Shared API Contracts"| DesktopCore
    DesktopCore -.->|"Optional Online Sync / QueryMind API (HTTPS)"| Backend

    Backend -->|"Token Validation / OIDC / AuthN"| IdP
    Backend -->|"SQL Generation, Minimized Schema & Sanitized Errors (TLS, No DB Credentials)"| CloudAI
    DesktopCore -.->|"Phase 3 Local Inference (No External Transmission)"| LocalAI
    DesktopCore -.->|"Optional BYOK Cloud AI (TLS, Explicit User Consent)"| CloudAI

    Backend -->|"Least-Privilege SQL & Metadata Queries (TLS)"| RemoteOracle
    Backend -->|"Least-Privilege SQL & Metadata Queries (TLS)"| RemotePG
    DesktopCore -.->|"Phase 3 Native Local Connector"| LocalDB
    DesktopCore -.->|"Optional Remote DB (TLS)"| RemoteOracle
    DesktopCore -.->|"Optional Remote DB (TLS)"| RemotePG

    Backend -->|"Encrypted Credentials, Approvals, Ledgers, Audit"| AppStore
    Backend -->|"Key Wrapping / Platform AI Secrets"| SecretVault
    DesktopCore -.->|"Phase 3 OS Keychain / Local Secrets"| SecretVault
    Backend -->|"Structured Logs & Metrics (Redacted)"| ObsSink
```

### System Context Boundary Summary

| Boundary                                     | Owner                       | Permitted Crossing Data                                                                                                    | Explicitly Prohibited Crossing Data                                                                                                                          |
| :------------------------------------------- | :-------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User ↔ Web / Desktop UI**                  | User / QueryMind UI         | NL prompts, schema summaries, SQL previews, approval tokens, tabular/chart results                                         | Platform AI keys, raw BYOK keys, decrypted DB passwords                                                                                                      |
| **Web Client ↔ QueryMind Backend**           | QueryMind                   | Authenticated session tokens, validated DTOs, explicit approval submissions                                                | Unauthenticated execution calls, client-asserted tenant IDs                                                                                                  |
| **Desktop UI ↔ Desktop Local Core**          | QueryMind                   | Local IPC DTOs, validated queries, SQL previews, explicit human approvals, local result pages                              | Raw DB passwords, decrypted BYOK keys, bypass of AST/policy/approval checks                                                                                  |
| **Desktop Local Core ↔ Local AI / Local DB** | User / QueryMind Local Core | On-device minimized schema/prompts, local least-privilege SQL and metadata queries                                         | Unapproved DDL/admin SQL, external cloud transmission when Local AI is selected (requires explicit user authorization and privacy compliance)                |
| **Backend ↔ Auth Service (IdP)**             | External or QueryMind       | Identity claims, session verification tokens, MFA/auth status                                                              | Database credentials, SQL payloads, query results                                                                                                            |
| **Backend ↔ External AI Providers**          | External Third Parties      | Minimized schema metadata, sanitized NL question, dialect rules, sanitized & classified DB error summaries, server API key | Database credentials, host/port connection strings, raw table rows, raw DB error messages, hostnames/IPs/internal paths, DB usernames, raw prompt injections |
| **Backend ↔ Oracle / PostgreSQL**            | Customer / Connection Owner | Least-privilege metadata queries, revalidated & approved DML/SELECT statements                                             | Unapproved AI SQL, DDL/admin commands in MVP, multi-statement payloads                                                                                       |

---

## 3. Logical Component Architecture

Diagram 2 maps the 21 required logical components across clear responsibility layers and shows the strict firewall between the **AI Generation Pipeline** and the **Deterministic SQL Governance & Execution Pipeline**. Note that AST parsing (C11), deterministic policy evaluation (C12), and approval management (C13) are independently orchestrated by Application API (C3) during generation/edit preview and by SQL Execution Engine (C14) immediately prior to execution, without direct C11 → C12 → C13 coupling.

```mermaid
flowchart TB
    subgraph ClientLayer["1. Presentation Layer"]
        C1["Presentation Layer (Web UI & Shared Phase 3 Desktop UI)"]
    end

    subgraph EdgeLayer["Edge, Identity & Access"]
        C2["2. Authentication & Authorization"]
        C3["3. Application API (Cloud Backend / Phase 3 Desktop Local Core)"]
        C4["4. User & Workspace Management"]
    end

    subgraph ContextAndDBConfig["Connection & Schema Control"]
        C5["5. Database Connection Management"]
        C6["6. Database Metadata & Schema Intelligence"]
    end

    subgraph AISubsystem["Probabilistic AI Pipeline (Untrusted Output Producer)"]
        C7["7. AI Gateway & Model Catalogue"]
        C8["8. Provider Adapter Layer (Cloud & Phase 3 Local Runtime)"]
        C9["9. Prompt & Context Management (Sanitization & Untrusted Framing)"]
        C10["10. SQL Generation Engine"]
        C19["19. Trial Credit & Usage Management"]
    end

    subgraph GovernanceAndExec["Deterministic SQL Governance & Execution Boundary"]
        C11["11. SQL Parsing & Validation (AST)"]
        C12["12. Deterministic SQL Policy Engine"]
        C13["13. SQL Approval Management"]
        C14["14. SQL Execution Engine & Transaction Control"]
        C15["15. Oracle Database Adapter"]
        C16["16. PostgreSQL Database Adapter"]
    end

    subgraph ResultsAndPlatform["Results, Analytics, Audit & Telemetry"]
        C17["17. Query Result Processing"]
        C18["18. Visualization & Analytics (Phase 2)"]
        C20["20. Query History & Audit"]
        C21["21. Monitoring & Observability"]
    end

    C1 --> C3
    C3 --> C2
    C3 --> C4
    C3 --> C5
    C3 --> C6
    C3 -->|"Generate / Regenerate SQL"| C10
    C3 -->|"Parse Candidate / Edited SQL"| C11
    C3 -->|"Evaluate Validated AST"| C12
    C3 -->|"Create / Manage Approval"| C13
    C3 --> C14
    C3 --> C17
    C3 --> C20

    C6 --> C5
    C5 --> C15
    C5 --> C16
    C6 --> C15
    C6 --> C16

    C10 --> C6
    C10 --> C9
    C10 --> C7
    C7 --> C19
    C7 --> C8

    C11 -->|"Verify Referenced Objects"| C6
    C12 -->|"Read Connection Policies & Limits"| C5
    C5 -->|"Config Version & Invalidation"| C13

    C14 -->|"Pre-Execution AST Re-Parse"| C11
    C14 -->|"Pre-Execution Policy Re-Check"| C12
    C14 -->|"Atomic Claim & Verify"| C13
    C14 -->|"Verify Connection & Config Version"| C5
    C14 -.->|"Schema Drift Invalidation"| C6
    C14 --> C15
    C14 --> C16

    C14 -->|"Bounded Raw Results"| C17
    C17 -->|"Normalized Result Slice (Phase 2)"| C18

    C5 --> C20
    C12 --> C20
    C13 --> C20
    C14 --> C20
    C19 --> C20
    C3 --> C21
    C7 --> C21
    C14 --> C21
```

### Component Specifications (Components 1–21)

#### 1. Presentation Layer

- **Responsibilities:** Renders the web interface (Phase 1–2) and shared desktop UI (Phase 3), manages local UI state, displays schema explorer, NL chat/query workspace, SQL preview with operation/risk highlights, inline SQL editor, explicit approval controls, tabular results (pagination, sorting, filtering), and usage/quota views.
- **Inputs:** User interactions, structured API responses, SQL previews, safety warnings, tabular result pages, error codes.
- **Outputs:** Validated client requests (auth, connection setup, NL questions, explicit SQL approval/rejection, SQL edits, export triggers).
- **Boundaries:** Never holds platform AI keys, never holds raw DB credentials after submission, and never performs authoritative security checks (all frontend validation is advisory only).

#### 2. Authentication and Authorization

- **Responsibilities:** Verifies user identity, manages secure sessions/tokens, resolves user roles (`Application User`, `Database Connection Owner`, `Platform Administrator`, `Developer`), and enforces RBAC and workspace/resource ownership checks on every request.
- **Inputs:** Credentials/OIDC assertions, session/bearer tokens, target workspace/connection/query identifiers.
- **Outputs:** Verified `SecurityContext` (user ID, workspace ID, role claims) or `401/403` authorization denial.
- **Boundaries:** Fails closed on missing, expired, or mismatched workspace/user claims. Does not contain SQL business logic or database connection details.

#### 3. Application API

- **Responsibilities:** Exposes versioned HTTP/REST (or RPC) endpoints (running in the Cloud Backend in Phase 1–2 and identically via the **Desktop Local Core** in Phase 3), validates request DTOs (types, sizes, required fields, formats), applies API rate limits and request size caps, maps internal domain failures to safe client error responses, and **independently orchestrates** request flow across backend modules—calling SQL generation (C10), AST parsing (C11), deterministic policy evaluation (C12), approval issuance/management (C13), execution (C14), and result processing (C17) as separate explicit stages.
- **Inputs:** Client HTTP/IPC requests and `SecurityContext`.
- **Outputs:** Normalized JSON API responses, safe error envelopes (never leaking internal stack traces, secrets, or SQL internals), correlation IDs.
- **Boundaries:** Thin orchestration layer only—contains no SQL parsing, no business policy rules, and no direct database driver calls.

#### 4. User and Workspace Management

- **Responsibilities:** Manages user profiles, workspace creation/membership, workspace-level default settings (e.g., preferred AI usage mode, privacy disclosure acknowledgement), and tenant-scoped resource ownership boundaries.
- **Inputs:** Authenticated identity profile, workspace configuration commands, admin policy updates.
- **Outputs:** User/workspace records, tenant scope descriptors for downstream authorization checks.
- **Boundaries:** Enforces strict workspace isolation so users cannot enumerate or access another workspace's connections, BYOK keys, or query history.

#### 5. Database Connection Management

- **Responsibilities:** Manages saved remote Oracle and PostgreSQL connection profiles (Web MVP) and local connection descriptors (Phase 3 Desktop) using **structured, individually validated connection fields** (engine, host, port, service name/SID or database name, TLS/SSL mode, schema/`search_path` — never accepting arbitrary raw TNS descriptors or multi-host connection strings); enforces network egress and SSRF protections (address validation, DNS resolution/rebinding checks, deployment-policy allowlisting, permitted port/protocol checks) before probing or connecting; tests connectivity; encrypts/decrypts credentials via the secret boundary; tracks connection health/status; maintains a monotonic **`connectionConfigVersion`** and deterministic **target fingerprint** (host/port/service/database/schema/credential version/operation policy); triggers immediate approval invalidation in Component 13 whenever connection configuration, credentials, or operation policies change; enforces global and per-connection pool resource ceilings; and manages disconnect/delete lifecycle (purging credentials and sensitive endpoints while preserving immutable audit references per §10.1).
- **Inputs:** Connection configuration DTOs, test/connect/disconnect commands, `SecurityContext`, deployment egress policy.
- **Outputs:** Encrypted connection profile persistence, `connectionConfigVersion`/target fingerprint, live connectivity test status, authorized connection descriptors for adapters and Schema Intelligence, egress/SSRF audit events on rejection.
- **Boundaries:** Never returns stored database passwords/secrets in API responses or logs; never exposes connection strings to AI components; never connects to disallowed network targets.

#### 6. Database Metadata and Schema Intelligence

- **Responsibilities:** _(Groups schema discovery, normalization, indexing, and retrieval — incorporating SRS §7's Retrieval Engine.)_ Extracts schemas, tables, columns, data types, PKs, FKs, relationships, indexes, views, materialized views (Oracle), synonyms (Oracle, cycle-guarded), enums (PostgreSQL), and table/column comments (`SRS` FR-03) using least-privilege catalog visibility and default Oracle system-schema filtering; normalizes dialect-specific catalog results into a canonical schema graph; maintains searchable metadata indexes; retrieves the minimal relevant schema subset for a user's question; manages cache freshness, **single-flight schema refresh protection** (coalescing concurrent refreshes per connection), and invalidation.
- **Grouping Rationale:** Metadata extraction, normalization, indexing, and retrieval operate on the same canonical schema graph and share staleness/invalidation lifecycles. Grouping them under one module boundary prevents schema-drift bugs while keeping the underlying **retrieval strategy pluggable** for benchmarking (`UNDER EVALUATION`).
- **Inputs:** Connection ID, authorized connection descriptor (C5), adapter introspection results, natural-language query terms, refresh triggers.
- **Outputs:** Canonical normalized schema model, ranked minimal schema context slice (tables, columns, join keys, constraints, untrusted-tagged comments).
- **Boundaries:** Operates strictly on schema metadata—never reads or caches confidential table row data by default; enforces connection/workspace ownership before returning metadata; marks catalog comments as untrusted data.

#### 7. AI Gateway

- **Responsibilities:** _(Incorporates SRS §7 AI Model Management / Model Catalogue.)_ Provides the single provider-independent control plane for AI inference. Resolves active usage mode (`QueryMind API`, `BYOK`, or Phase 3 `Local AI`), selects authorized provider/model from the Model Catalogue, enforces server-side trial credit pre-checks and rate limits via Component 19, enforces privacy disclosure boundaries (requiring explicit user authorization before any Local-to-Cloud transition), normalizes provider errors vs quota errors vs local runtime failures, and records provider/model telemetry.
- **Inputs:** Normalized inference request (system/user messages, dialect, token budget, mode selection, `SecurityContext`).
- **Outputs:** Normalized AI completion response (candidate SQL, explanation, clarification flag, token counts, provider/model ID) or categorized error (`PROVIDER_ERROR`, `QUOTA_EXHAUSTED`, `LOCAL_RUNTIME_ERROR`, `TIMEOUT`, `INVALID_OUTPUT`).
- **Boundaries:** Never executes SQL, never silently falls back from exhausted QueryMind trial credits to platform-paid inference, never silently switches from Local AI to Cloud AI, and never leaks platform or BYOK keys.

#### 8. Provider Adapter Layer

- **Responsibilities:** Implements provider-specific wire protocols, authentication headers, request/response translation, model-capability mapping, and provider catalogue sync behind the AI Gateway's uniform interface. Covers external cloud APIs (Phase 1+) and Phase 3 local inference runtimes (via Desktop Local Core runtime adapter).
- **Inputs:** Provider-agnostic inference request, decrypted per-request API key (platform or BYOK) or local runtime endpoint config.
- **Outputs:** Normalized provider response, raw token usage metadata, mapped provider or local runtime error codes.
- **Boundaries:** Stateless transport translation only; does not persist keys, make billing/quota decisions, or construct business prompts.

#### 9. Prompt and Context Management

- **Responsibilities:** Assembles structured, dialect-specific prompts combining role instructions, untrusted-input isolation framing (prompt-injection mitigation for NL input, DB schema comments, and sanitized error summaries), trimmed conversational history strictly isolated to the active connection session (`SRS` FR-13), and the minimized schema slice from Component 6 within model context/token budgets. Enforces the **mandatory database error sanitization gate** before any execution error context is forwarded to external AI providers.
- **Inputs:** Natural-language question, single-connection session turn history, target DB dialect (`Oracle` or `PostgreSQL`), retrieved schema slice, pre-sanitized/classified error summary (if regenerating), target model context limits.
- **Outputs:** Structured prompt payload enforcing deterministic JSON/structured output format (SQL candidate, explanation, confidence/ambiguity questions).
- **Boundaries:** Never embeds database credentials, secrets, raw unsanitized database errors, cross-connection history, or unrequested confidential row data into prompts; strictly isolates untrusted metadata/error content from system instructions.

#### 10. SQL Generation Engine

- **Responsibilities:** Coordinates natural-language-to-SQL orchestration (`SRS` FR-04, FR-07, FR-15): detects ambiguity or missing parameters (triggering user clarification rather than guessing), invokes Prompt & Context Management and AI Gateway, parses structured AI responses, handles execution-guided correction requests using **sanitized, classified error summaries only**, and returns untrusted candidate SQL to the orchestrator (Application API) for independent deterministic validation.
- **Inputs:** User NL question, single-connection session context, connection ID, optional sanitized execution error summary for user-requested regeneration.
- **Outputs:** Either a clarification request back to the user OR an untrusted candidate SQL + explanation returned to Component 3 for independent AST parsing and policy evaluation.
- **Boundaries:** Candidate SQL produced here is strictly **untrusted**. This component has zero authority to approve SQL, bypass validation, call governance components directly as an approval shortcut, or call database adapters.

#### 11. SQL Parsing and Validation

- **Responsibilities:** Parses candidate or user-edited SQL using a dialect-aware structured SQL parser/AST engine (`UNDER EVALUATION`, never regex-only); performs **recursive full-AST traversal** across all CTEs, subqueries, expressions, and function calls (never checking only the root statement node); rejects malformed syntax, multi-statement payloads, comments hiding stacked queries, disallowed procedural blocks, dialect identifier-length violations, and unreferenced/non-existent schema objects (verified independently against Component 6 metadata). Performs all deterministic canonicalization/normalization or SQL-level row-limit insertion **prior to preview and approval** so previewed SQL and executed SQL are identical.
- **Inputs:** Raw SQL string (AI-generated or user-edited), target dialect (`Oracle` or `PostgreSQL`), authorized schema metadata snapshot (C6).
- **Outputs:** Complete typed SQL AST, final pre-preview canonical SQL representation, all detected statement/clause/function nodes (including nested CTEs and subqueries), referenced objects/columns, and structured validation result (`VALID` or `REJECTED` with reasons).
- **Boundaries:** Deterministic, stateless, and independently invoked by C3 (preview/edit) and C14 (pre-execution revalidation); does not use AI; rejects anything outside supported dialects or ambiguous grammar; never rewrites SQL after approval.

#### 12. Deterministic SQL Policy Engine

- **Responsibilities:** Independently evaluates the complete recursively traversed AST from Component 11 against deterministic security and governance policies read from Component 5: enforces `SELECT`, `INSERT`, `UPDATE`, and `DELETE` permissions; unconditionally blocks DDL (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`), unrestricted admin statements (`GRANT`, `REVOKE`, `ALTER SYSTEM`, etc.), **writable CTEs**, **`SELECT INTO`**, **`MERGE`**, and **`SELECT ... FOR UPDATE`** in the MVP; enforces explicit allowlists for system catalog access and blocks dangerous built-in/host-access/dynamic-SQL functions across all nested expressions; detects dangerous writes (missing/tautological `WHERE`) and anomalous/tautological `SELECT` predicates; and attaches configurable execution guardrails (timeouts, driver fetch caps, pre-commit affected-row write thresholds) and risk classifications.
- **Inputs:** Full validated SQL AST, workspace/connection operation policy and write thresholds (C5), catalog/function allowlists, user role/permissions, target database dialect.
- **Outputs:** Policy decision (`ALLOW`, `ALLOW_WITH_WARNING`, or `DENY`), risk level, list of policy warnings, enforced execution guardrails (timeout, driver fetch cap, pre-commit write threshold, read-only transaction flag for `SELECT`).
- **Boundaries:** Completely independent of AI prompts, LLM confidence scores, C11 internals, and C13 approval issuance. Always denies on policy mismatch, disallowed nested construct, or parser uncertainty.

#### 13. SQL Approval Management

- **Responsibilities:** Manages the human-in-the-loop approval lifecycle (`SRS` FR-09) as an independent governance store orchestrated by C3 and C14. Issues an approval challenge bound cryptographically/deterministically to the **exact byte-for-byte previewed SQL**, AST hash, `connectionId`, **`connectionConfigVersion` / target fingerprint**, `workspaceId`, `userId`, execution policy snapshot, and expiration timestamp. Enforces the standardized approval state vocabulary (`PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `INVALIDATED`, `EXPIRED`, `EXECUTING`, `CONSUMED`) and strict state transitions (`PENDING_APPROVAL` → `APPROVED` / `REJECTED` / `INVALIDATED` / `EXPIRED`; `APPROVED` → `EXECUTING` / `INVALIDATED` / `EXPIRED`; `EXECUTING` → `CONSUMED`), invalidates prior approvals immediately on SQL edits, connection configuration changes, or connection switches, and enforces single-use atomic consumption (`CONSUMED` is strictly terminal and can never return to `APPROVED`), replay prevention, and idempotency.
- **Inputs:** Policy-evaluated preview SQL artifact, user edit events, connection config change / switch events (C5), explicit user approve/reject decisions, atomic execution claim requests (C14).
- **Outputs:** Immutable `ApprovalRecord` / single-use approval token, atomic claim pass/fail on execution request.
- **Boundaries:** AI cannot invoke approval transitions; only an authenticated, authorized human user in the matching workspace/session can approve; never allows execution unless previewed SQL matches byte-for-byte.

#### 14. SQL Execution Engine

- **Responsibilities:** _(Incorporates SRS §7 Transaction Manager.)_ Orchestrates authorized query execution (`SRS` FR-10, FR-11). Verifies user authorization and active `connectionConfigVersion`/target fingerprint (C5); atomically claims the approval token (`APPROVED` → `EXECUTING`) with idempotency verification via Component 13; triggers **mandatory independent pre-execution AST + policy revalidation** (Components 11 & 12) verifying exact byte-for-byte SQL equality; acquires an adapter session; enforces explicit **`autocommit = false`** for controlled write transactions; validates driver-reported affected rows against policy thresholds **prior to `COMMIT`** (rolling back if exceeded); applies query timeouts with server-side cancellation and driver-level bounded result fetching; records **`INDETERMINATE`** without automatic retry if commit acknowledgement is lost; evicts compromised physical connections when rollback, cancellation, or session reset fails; and computes bounded, time-limited write impact estimates when requested.
- **Grouping Rationale:** Execution orchestration, timeout/row-limit enforcement, and transaction/rollback lifecycle share the exact same database session and unit-of-work handle. Separating Transaction Manager into an independent service would fragment transaction ownership and introduce session leak or partial-commit risks.
- **Inputs:** Execution request (approval token, idempotency key, `SecurityContext`), policy guardrails.
- **Outputs:** Execution status (`SUCCEEDED`, `ROLLED_BACK`, `FAILED`, `TIMED_OUT`, `INDETERMINATE`), bounded raw result stream/rows, affected row count, execution duration, sanitized domain error classification.
- **Boundaries:** Refuses to execute without a valid, unexpired, atomically claimed approval, matching `connectionConfigVersion`, exact SQL equality, and passing independent pre-execution revalidation.

#### 15. Oracle Database Adapter

- **Responsibilities:** Encapsulates all Oracle-specific connectivity, driver lifecycle, TLS/wallet/network configuration, connection pooling and session-state reset, bind-variable formatting (`:param`), Oracle data-dictionary introspection (`ALL_TABLES`, `ALL_TAB_COLUMNS`, `ALL_CONSTRAINTS`, `ALL_CONS_COLUMNS`, `ALL_VIEWS`, `ALL_MVIEWS`, `ALL_SYNONYMS`, `ALL_INDEXES`, `ALL_TAB_COMMENTS`, `ALL_COL_COMMENTS`) with default system-schema filtering, version-aware identifier length rules (30/128 bytes), empty-string-as-`NULL` semantics, driver-level bounded cursor fetching without unsafe SQL rewriting, statement-level failure vs explicit transaction rollback handling, native server-side query cancellation, graceful fallback when `EXPLAIN PLAN` privileges are missing, and `ORA-*` error normalization.
- **Inputs:** Authorized Oracle connection descriptor, canonical introspection requests or revalidated Oracle SQL + execution timeout/fetch limits.
- **Outputs:** Normalized metadata records, bounded result sets/affected-row counts, Oracle-specific error mappings mapped to safe domain errors.
- **Boundaries:** Isolated strictly from PostgreSQL logic; never executes unvalidated dynamic SQL strings from untrusted input.

#### 16. PostgreSQL Database Adapter

- **Responsibilities:** Encapsulates all PostgreSQL-specific connectivity, SSL/TLS modes, connection pooling and session reset (`DISCARD ALL` / equivalent), parameterized query binding (`$1`, `$2`), PostgreSQL catalog introspection (`information_schema` / `pg_catalog`, `pg_type`/`pg_enum`, `pg_description`) filtered by catalog privilege visibility (`has_schema_privilege`, `has_table_privilege`, `pg_table_is_visible`), 63-byte identifier limits, distinct `''` vs `NULL` semantics, driver-level bounded cursor fetching without unsafe SQL rewriting, aborted-transaction (`25P02`) handling and rollback/savepoint semantics, out-of-band server-side query cancellation, and `SQLSTATE` error normalization.
- **Inputs:** Authorized PostgreSQL connection descriptor, canonical introspection requests or revalidated PostgreSQL SQL + execution timeout/fetch limits.
- **Outputs:** Normalized metadata records, bounded result sets/affected-row counts, normalized `SQLSTATE` domain errors.
- **Boundaries:** Isolated strictly from Oracle logic; respects PostgreSQL schema search paths and transactional semantics.

#### 17. Query Result Processing

- **Responsibilities:** Normalizes heterogeneous Oracle and PostgreSQL driver result types (dates, LOBs/clobs, decimals, `NULL` vs empty strings, binary indicators) into safe JSON-serializable tabular structures; manages short-lived, owner-scoped **bounded fetched result buffers**; applies pagination, sorting, and filtering strictly over that bounded buffer (without silently re-executing SQL); enforces truncation warnings, export authorization checks, export size limits, and safe `CSV`/`JSON` export serialization (including **CSV formula-injection neutralization**); computes safe result metadata (column types, row counts, execution timing) without persisting confidential full result sets; and feeds normalized bounded result slices to Component 18 (`Visualization and Analytics`) in Phase 2+.
- **Inputs:** Raw bounded adapter result set from C14, execution metadata, `SecurityContext`, pagination/sort/filter/export parameters.
- **Outputs:** Paginated tabular response DTO, safe authorized export stream (`CSV`/`JSON`), normalized bounded result slice for Component 18, result summary metadata for Query History.
- **Boundaries:** Bounded memory/row processing; never silently re-executes SQL on page/sort/filter changes; enforces buffer ownership and expiry; never exposes raw database driver objects or unmasked binary dumps; separates data normalization from chart rendering.

#### 18. Visualization and Analytics

- **Responsibilities:** Analyzes normalized, bounded tabular result metadata/shapes received from Component 17 (numeric, categorical, time-series columns) to recommend and generate chart specifications (bar, line, pie, summary KPIs) and supports switching between table and chart views (`SRS` FR-12).
- **Grouping/Separation Rationale:** Kept distinct from Component 17 (`Query Result Processing`) because result normalization, pagination, and export are **Phase 1 MVP** mandatory capabilities, whereas interactive charting and conversational analytics are **Phase 2** expansions (`SRS` §2.1 vs §2.2). Separating them prevents Phase 2 visualization complexity from coupling to Phase 1 core tabular delivery.
- **Inputs:** Normalized result schema and bounded result slice strictly from Component 17, user chart configuration.
- **Outputs:** Declarative chart specification / aggregated series DTOs.
- **Boundaries:** Operates only on already-authorized, processed, bounded results from Component 17; never bypasses C17 and never triggers database queries directly.

#### 19. Trial Credit and Usage Management

- **Responsibilities:** Maintains the per-user trial credit ledger (`SRS` FR-16); enforces **one-time trial eligibility and anti-abuse controls** (`UNDER EVALUATION`: account/workspace eligibility checks, duplicate grant prevention, concurrency-safe atomic issuance, idempotent grant issuance, abuse detection/administrative review, and immutable grant/reversal auditing); enforces **atomic pre-inference credit reservations** (`reservationId` + `idempotencyKey`) with per-user concurrency protection for `QueryMind API` mode; performs **idempotent settlement** upon completion and **refund/release** on unbilled provider failures; applies configurable policy (`UNDER EVALUATION`) for provider-billed but AST/policy-rejected SQL generations; tracks token/request usage across `QueryMind API` and `BYOK` (where reported); applies per-user/workspace rate limits; audits every grant, reversal, reservation, settlement, and release transition; and enforces hard stops when trial credits reach zero without silent fallback to platform billing.
- **Inputs:** `SecurityContext`, AI usage mode, `idempotencyKey`, `reservationId`, estimated/actual token counts, provider billing outcome, admin quota policy rules.
- **Outputs:** Atomic reservation decision (`RESERVED` with `reservationId` / `QUOTA_EXHAUSTED` / `RATE_LIMITED`), settlement/release confirmation, ledger & audit entries, usage dashboard metrics.
- **Boundaries:** Server-side authoritative only; never trusts client-reported token counts for billing/trial enforcement; prevents concurrent-request credit bypasses and duplicate retry deductions.

#### 20. Query History and Audit

- **Responsibilities:** Persists query session history (`SRS` FR-14), generated SQL versions, approval/rejection/invalidation events, execution outcomes (including `INDETERMINATE` states), connection references, provider/model metadata, and security-relevant audit events (connection changes, failed validations, policy blocks, cross-tenant denials, connection evictions). Enforces strict redaction so secrets, credentials, raw DB error leaks, and confidential query result rows are excluded.
- **Inputs:** Structured domain events from API, DB Connection Mgmt (C5), SQL Policy Engine (C12), Approval Manager (C13), Execution Engine (C14), and Usage Management (C19).
- **Outputs:** Immutable audit log entries, user/workspace-scoped query history views, admin security audit feeds.
- **Boundaries:** Append-only semantics for security audit events; strict tenant scoping on reads; redacts all sensitive credentials and bulk row payloads; decouples immutable audit retention from `Workspace` and `Database Connection` deletion (§10.1).

#### 21. Monitoring and Observability

- **Responsibilities:** Collects structured application logs, latency histograms (schema retrieval, AI inference, AST validation, DB execution), error-rate counters, connection pool health, and resource utilization metrics for operational health and benchmarking (`SRS` NFR-03, §10).
- **Inputs:** Redacted telemetry events, health probes, trace/correlation IDs from all backend modules.
- **Outputs:** Metrics, distributed traces, health status endpoints, operational alerts.
- **Boundaries:** Strictly prohibits logging passwords, API keys, DB credentials, access tokens, PII, or confidential query result sets (`AGENTS.md` §9).

### SRS §7 Logical Component Traceability

| SRS §7 Component                         | Mapped Architecture Component(s) in QM-003.1                                                                                    | Lifecycle Phase                            |
| :--------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------- |
| 1. Presentation Layer                    | Component 1 (Presentation Layer)                                                                                                | Phase 1–3                                  |
| 2. Application API                       | Component 3 (Application API) + Component 4 (User & Workspace Mgmt)                                                             | Phase 1–3                                  |
| 3. Authentication and Session Management | Component 2 (Authentication and Authorization)                                                                                  | Phase 1–3                                  |
| 4. AI Provider Gateway                   | Component 7 (AI Gateway) + Component 8 (Provider Adapter Layer)                                                                 | Phase 1–3                                  |
| 5. AI Model Management                   | Component 7 (AI Gateway & Model Catalogue) + Component 19 (Usage Mgmt)                                                          | Phase 1–3                                  |
| 6. Schema Intelligence                   | Component 6 (Database Metadata and Schema Intelligence)                                                                         | Phase 1–3                                  |
| 7. Retrieval Engine                      | Component 6 (Retrieval sub-module, pluggable strategy `UNDER EVALUATION`)                                                       | Phase 1–3 (expanded Phase 2)               |
| 8. SQL Generation Engine                 | Component 9 (Prompt & Context Mgmt) + Component 10 (SQL Generation Engine)                                                      | Phase 1–3                                  |
| 9. SQL Parser and Policy Engine          | Component 11 (SQL Parsing & Validation) + Component 12 (Deterministic SQL Policy Engine)                                        | Phase 1–3                                  |
| 10. Approval Manager                     | Component 13 (SQL Approval Management)                                                                                          | Phase 1–3                                  |
| 11. Transaction Manager                  | Component 14 (SQL Execution Engine & Transaction Control)                                                                       | Phase 1–3                                  |
| 12. Database Adapter Layer               | Component 5 (DB Connection Mgmt) + Component 15 (Oracle) + Component 16 (PostgreSQL)                                            | Phase 1–3                                  |
| 13. Audit and Usage Management           | Component 19 (Trial Credit & Usage) + Component 20 (Query History & Audit) + Component 21 (Observability)                       | Phase 1–3                                  |
| 14. Benchmark and Evaluation Framework   | Isolated offline/online evaluation harness (§5.3.1) consuming benchmark fixtures/sandboxes and C6, C7, C10, C11, C21 metrics    | Phase 2 / Research (`SRS` §2.2, §2.4, §10) |
| 15. Desktop Native Integration Layer     | Desktop UI Shell + Desktop Local Core + Native Local DB Connector + Local AI Runtime Adapter (extends C1, C3, C5, C8, C15, C16) | Phase 3 Desktop (`SRS` §2.3)               |

---

## 4. End-to-End Request Lifecycle

### 4.1 Natural-Language-to-SQL Sequence Diagram (Steps 1–11)

Diagram 3 depicts authentication, connection selection, schema preparation, AI SQL generation, independently orchestrated deterministic AST parsing and policy evaluation, and preview generation, including failure and rejection paths.

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant UI as Presentation Layer
    participant API as Application API
    participant Auth as AuthN & AuthZ
    participant Conn as DB Connection & Schema Intelligence
    participant AI as AI Gateway & SQL Gen Engine
    participant Quota as Trial Credit & Usage Mgmt
    participant Parser as SQL Parser (AST)
    participant Policy as Deterministic Policy Engine
    participant Appr as SQL Approval Management
    participant Audit as History & Audit

    U->>UI: 1. Sign in & select DB connection
    UI->>API: Request with auth token & connectionId
    API->>Auth: Verify session & workspace ownership
    alt Authentication or Authorization Fails
        Auth-->>API: 401 / 403 Denied
        API-->>UI: Access denied error
    else Authorized
        Auth-->>API: Verified SecurityContext
        API->>Conn: 2-4. Verify connection authZ, config version & fetch/refresh schema metadata
        alt DB Unreachable / Connection Error
            Conn-->>API: Connection unavailable
            API-->>UI: Safe connection error message
        else Metadata Ready
            Conn-->>API: Authorized schema snapshot & config version
            UI-->>U: Connection & schema ready (new isolated Query Session)
        end
    end

    U->>UI: 5. Submit natural-language question
    UI->>API: POST /query/generate (sessionId, connectionId, question, mode, modelId)
    API->>Auth: Re-verify connection, session binding & workspace scope
    API->>Conn: 6. Retrieve relevant schema slice (no DB credentials)
    Conn-->>API: Minimized schema context (comments tagged untrusted)
    API->>AI: 7-8. Build isolated prompt & request SQL generation
    AI->>Quota: Atomically reserve trial credit (reservationId, idempotencyKey) & check rate limit
    alt Trial Credits Exhausted or Rate Limited
        Quota-->>AI: QUOTA_EXHAUSTED / RATE_LIMITED
        AI->>Audit: Log quota event
        AI-->>API: Quota error (prompt user to configure BYOK)
        API-->>UI: Display quota exhaustion & mode switch option
    else Reservation Held / BYOK Authorized
        AI->>AI: Call Provider Adapter (timeout & error guarded)
        alt Provider Timeout / Failure / Unbilled Error
            AI->>Quota: Release/refund reservation (idempotent, reservationId)
            AI->>Audit: Log provider error & credit release (no secrets)
            AI-->>API: Categorized provider/generation error
            API-->>UI: Explain failure & offer retry/switch
        else Invalid AI Output or Ambiguous Question
            AI->>Quota: Settle or release reservation per configurable policy (idempotent)
            AI->>Audit: Log clarification/invalid-output & ledger settlement
            AI-->>API: Clarification questions or invalid-output error
            API-->>UI: Request clarification or offer regeneration
        else Candidate SQL Generated
            AI-->>API: Untrusted candidate SQL & explanation
            API->>Parser: 9. Recursive AST parse & pre-preview canonicalization
            Parser->>Conn: Verify referenced objects against authorized schema
            alt Syntax Invalid / Unresolved Objects / Parser Uncertainty
                Parser->>Quota: Settle or release reservation per policy (idempotent, reservationId)
                Parser->>Audit: Log AST validation failure & ledger outcome
                Parser-->>API: Validation rejection details
                API-->>UI: Display blocked SQL reason (cannot approve)
            else Validated Typed AST & Final Canonical SQL
                Parser-->>API: Typed AST & final preview SQL
                API->>Policy: 10. Evaluate AST against connection policy (C5) & MVP rules
                alt Writable CTE / DDL / Admin / Policy Violation
                    Policy->>Quota: Settle or release reservation per policy (idempotent, reservationId)
                    Policy->>Audit: Log policy rejection & ledger outcome
                    Policy-->>API: Policy rejection details
                    API-->>UI: Display blocked SQL reason (cannot approve)
                else Policy-Compliant
                    Policy-->>API: Policy decision, warnings & execution guardrails
                    API->>Quota: Settle reservation (idempotent, reservationId, per policy)
                    API->>Appr: 11. Create bound pending approval (exact SQL, configVersion, fingerprint)
                    Appr->>Audit: Record generated query, usage settlement & pending approval
                    Appr-->>API: SQL preview, operation type, tables, warnings, approvalToken
                    API-->>UI: Render SQL preview & explicit approval controls
                end
            end
        end
    end
```

### 4.2 SQL Approval and Execution Flow (Steps 12–17)

Diagram 4 illustrates explicit user approval, edit-driven and config-change invalidation, atomic `APPROVED` → `EXECUTING` consumption, independent pre-execution revalidation, controlled transaction execution (pre-commit row-threshold checks, `INDETERMINATE` commit handling, physical connection eviction), result processing, and audit recording.

```mermaid
flowchart TD
    Preview["11. SQL Preview Displayed (Final Canonical SQL, Operation, Tables, Warnings, Expiry)"] --> UserAction{"User Action / State Change?"}
    UserAction -->|"Reject"| RejectAudit["Record Rejection in Audit Log"] --> EndRejected["End: Operation Cancelled"]
    UserAction -->|"Connection Config Changed / Switched"| InvalidateCfg["Invalidate Prior Approval Token (Config/Context Mismatch)"] --> EndInvalidated["End: Re-Preview Required"]
    UserAction -->|"Edit SQL"| Invalidate["Invalidate Prior Approval Token"]
    Invalidate --> RevalidateEdit["API Re-runs AST Parser (C11) & Policy Engine (C12)"]
    RevalidateEdit -->|"Rejected"| BlockedEdit["Show Policy Rejection (Approval Disabled)"]
    RevalidateEdit -->|"Valid"| IssueNew["Issue New Bound Approval Snapshot"] --> Preview

    UserAction -->|"12. Explicit Approve & Execute"| CheckAuth["13. Verify AuthN/AuthZ, Config Version/Fingerprint, Expiry, Exact SQL & Idempotency Key"]
    CheckAuth -->|"Expired / Tampered / Config Drift / Duplicate / Unauthorized"| RejectExec["Deny Execution & Audit Security Event"] --> EndDenied["End: Execution Blocked"]

    CheckAuth -->|"Binding Valid"| ClaimApproval["Atomic Transition: APPROVED to EXECUTING (Single-Use)"]
    ClaimApproval -->|"Already Claimed / Replay"| RejectExec
    ClaimApproval -->|"Claimed"| PreExecReval["14. Independent Pre-Execution AST Re-Parse (C11) & Policy Re-Check (C12)"]
    PreExecReval -->|"Schema Drift / Policy Failure"| MarkFailed["Mark Approval CONSUMED & Execution FAILED (Audit)"] --> EndDenied

    PreExecReval -->|"Passed"| AcquireTx["15. Acquire Isolated DB Session (autocommit=false for writes; READ ONLY for SELECT)"]
    AcquireTx --> ExecDB["Execute Exact Approved SQL (Timeout, Server Cancel, Driver Fetch Cap)"]
    ExecDB -->|"DB Error / Timeout / Cancelled"| Rollback["Rollback Eligible Tx (or Abort PG Tx) & Sanitize Error"]
    Rollback -->|"Rollback or Cancel Failed"| EvictConn["Evict Physical Connection (Do Not Return to Pool)"] --> AuditFail
    Rollback -->|"Rollback Succeeded"| ResetSession["Reset Pool Session State"] --> AuditFail["17. Record Execution Outcome (ROLLED_BACK / FAILED / TIMED_OUT) & Audit"] --> EndFail["End: Safe Failure Reported"]

    ExecDB -->|"Write Executed"| CheckRows{"Pre-Commit Affected Rows <= Policy Limit?"}
    CheckRows -->|"Exceeded"| RollbackThreshold["Rollback Write Tx & Record ROLLED_BACK"] --> ResetSession
    CheckRows -->|"Within Limit"| CommitTx["Send COMMIT"]
    ExecDB -->|"SELECT Succeeded"| CommitRead["Close Read-Only Tx"] --> ResetSuccess

    CommitTx -->|"Commit Ack Lost / Timeout"| Indeterminate["Record INDETERMINATE (No Auto-Retry) & Evict Physical Connection"] --> EndIndet["End: Manual Verification Required"]
    CommitTx -->|"Commit Acknowledged"| ResetSuccess["Reset Pool Session State (Evict if Reset Fails)"]
    ResetSuccess --> ProcessResults["16. Query Result Processing (C17 Normalize, Paginate, Affected Rows; C18 Chart Slice)"]
    ProcessResults --> UpdateAudit["17. Finalize CONSUMED State, Query History, Audit Trail & Usage Ledger"]
    UpdateAudit --> ReturnUI["Return Bounded Results & Execution Metadata to UI"]
```

### 4.3 Step-by-Step Lifecycle Walkthrough (Steps 1–17)

1. **User Authenticates:** User authenticates via Component 2; a workspace-scoped `SecurityContext` is established.
2. **User Selects a Database Connection:** Presentation Layer submits the target `connectionId` to Application API, establishing an isolated `Query Session` bound strictly to that connection (see §4.5).
3. **Backend Verifies Connection Authorization:** Component 2 and Component 5 confirm the user/workspace owns or is authorized for that connection, resolve its `connectionConfigVersion`/target fingerprint, and validate connection health.
4. **Schema Metadata Is Retrieved:** Component 6 returns cached canonical schema metadata or introspects the target database via the Oracle (15) or PostgreSQL (16) adapter using least-privilege metadata queries and single-flight refresh protection.
5. **User Submits a Natural-Language Question:** Presentation Layer sends the question, active single-connection session ID, and selected AI mode/model to Application API.
6. **Backend Prepares Relevant Schema Context:** Component 6 retrieves the relevant subset of tables, columns, keys, and relationships; Component 9 constructs a prompt containing minimized schema context, dialect rules, and injection-isolation framing—never database credentials or raw DB errors.
7. **AI Gateway Selects Authorized Provider and Model:** Component 7 verifies the selected mode (`QueryMind API`, `BYOK`, or Phase 3 `Local AI`) and model eligibility via the catalogue, while Component 19 enforces rate limits and performs an **atomic pre-inference trial credit reservation** (`reservationId` + `idempotencyKey`) for `QueryMind API` mode before any external provider call is dispatched.
8. **SQL Generation Takes Place:** Component 10 invokes the selected provider via Component 8 (`Provider Adapter Layer`), returning an untrusted candidate SQL + plain-language explanation to Application API (C3), or a clarification prompt if the request is ambiguous.
9. **Generated SQL Is Parsed and Validated:** Application API independently invokes Component 11 to parse the candidate SQL with a dialect-specific AST parser, verifying syntax, single-statement structure, identifier-length constraints, and existence of referenced objects against authorized schema metadata (C6). Any canonicalization or SQL-level row-limit insertion occurs here **before preview**.
10. **Deterministic Security Policies Are Applied:** Application API independently passes the typed AST to Component 12 to allow only `SELECT`, `INSERT`, `UPDATE`, or `DELETE` within connection policies (C5); block DDL/admin/writable-CTE/disallowed constructs; flag missing or unsafe `WHERE` predicates on writes; and attach execution guardrails (timeout, driver fetch cap, pre-commit write threshold).
11. **SQL Preview Is Returned:** Application API invokes Component 13 to issue a bound `PENDING_APPROVAL` snapshot (binding the exact byte-for-byte previewed SQL, AST hash, `connectionId`, `connectionConfigVersion`/target fingerprint, `userId`, policy snapshot, and expiry), and returns the preview, explanation, referenced tables, risk warnings, and approval challenge to the UI.
12. **User Explicitly Approves the Exact SQL:** User inspects the SQL. If the user edits the SQL or the connection configuration changes, the previous approval is immediately invalidated and steps 9–11 repeat. Otherwise, the user clicks explicit approval to submit the bound approval token and an idempotency key.
13. **Backend Verifies Binding & Atomically Claims Approval:** Component 13 and Component 2 verify that the user matches the approval owner, workspace/connection/`connectionConfigVersion` match, the token has not expired, and the submitted SQL matches the previewed SQL byte-for-byte. Component 14 atomically transitions the approval from `APPROVED` to `EXECUTING` (single-use claim with idempotency check).
14. **SQL Is Revalidated Independently Before Execution:** Component 14 triggers an immediate independent pre-execution re-run of AST parsing (11) and policy checks (12) against current connection permissions and metadata to prevent Time-of-Check-to-Time-of-Use (TOCTOU) bypasses without modifying the approved SQL.
15. **Query Executes Using Authorized Database Connection:** Component 14 acquires a pooled session from Component 15 (Oracle) or Component 16 (PostgreSQL), enforces `autocommit = false` for writes (or database read-only transaction mode for `SELECT`), and runs the exact approved SQL under strict timeout (with server-side cancellation) and driver-level fetch caps. For writes, affected rows are validated against policy thresholds **before `COMMIT`** (rolling back if exceeded). Lost commit acknowledgements are recorded as `INDETERMINATE` without retry, and compromised sessions are evicted rather than returned to the pool.
16. **Results Are Processed and Returned:** Component 17 normalizes dialect data types, applies pagination/sorting/filtering, records row count or affected-row metrics, and returns bounded results to the Presentation Layer (and normalized bounded slices to Component 18 when enabled in Phase 2+).
17. **Usage and Audit Records Are Updated:** Component 19 ensures trial credit reservation settlement (idempotently settled post-inference per configurable policy, or released/refunded on unbilled provider failures) is reconciled, and Component 20 appends immutable audit records (reservation/settlement events, approval state transitions, execution outcome including `INDETERMINATE`, evictions, duration, model/provider used, redacted metadata) to Query History & Audit.

### 4.4 Failure, Clarification, and Rejection Paths

- **Clarification Path (Step 8):** When the NL question is ambiguous or lacks filter/table specificity, Component 10 returns structured clarification questions instead of guessing SQL; no approval record is created.
- **Quota Exhausted Path (Step 7):** When QueryMind API trial credits are exhausted, Component 19 blocks inference and returns `QUOTA_EXHAUSTED`, prompting the user to configure BYOK (or Local AI in Phase 3) without silently switching to platform-paid inference.
- **AST / Policy Rejection Path (Steps 9–10, 12, 14):** Malformed SQL, multi-statement injection attempts, DDL/admin statements, or unauthorized operations are blocked deterministically and logged; approval tokens are never issued or are immediately invalidated.
- **Execution / Rollback / Indeterminate Path (Step 15):** Timeouts, constraint violations, affected-row threshold breaches, or mid-transaction database failures trigger transaction rollback (and physical connection eviction if rollback or cancellation fails), return safe normalized diagnostics (sanitized before any AI regeneration per §5.4.1), and require fresh generation/revalidation/approval before any retry. Lost commit acknowledgements record `INDETERMINATE` and prohibit automatic retry.

### 4.5 Connection-Switch Context Isolation

Switching the active database connection during a conversational workflow is treated as a **hard security and correctness boundary**, not a soft metadata swap:

1. **Immutable Session-to-Connection Binding:** Each `Query Session` is immutably bound to a single `(workspaceId, userId, connectionId, dialect)`. Changing the selected database connection **starts a new `Query Session`** (or enforces an equivalent server-side hard context boundary initialized with an empty conversational buffer).
2. **Schema Context Isolation:** Cached schema slices, table graphs, column descriptions, and retrieval state from the previous connection are strictly excluded from prompts and validation for the new connection.
3. **Dialect Context Isolation:** Dialect instructions, identifier-casing/length rules, and `NULL`/empty-string semantics are reloaded strictly from the new connection's database engine (`Oracle` vs. `PostgreSQL`).
4. **Conversational Turn Isolation:** Prior natural-language questions, follow-up pronouns/references, generated SQL candidates, clarification threads, and execution error summaries from the previous connection are never injected into the new connection's prompt window.
5. **Pending Approval Protection:** Any `PENDING_APPROVAL` or `APPROVED` token belonging to the previous connection cannot execute against the newly selected connection—enforced deterministically on the backend by binding every approval to `(connectionId, connectionConfigVersion, targetFingerprint)` (and detached/invalidated in the active UI workspace on connection switch).

### 4.6 Result Pagination, Buffering, and Export Security

- **Bounded Buffer Pagination, Sorting, and Filtering:** Once Component 14 completes an approved `SELECT` execution up to the configured driver fetch cap, Component 17 holds the bounded result slice in a transient buffer and performs pagination, sorting, and filtering strictly over that fetched buffer. **The system must never silently re-execute SQL** against the target database when the user navigates pages, changes sort order, or adjusts result filters.
- **Explicit Re-Execution Rule:** Obtaining fresh data or querying beyond the bounded result slice requires an explicit user request (new query submission or explicit re-run) that undergoes standard AST validation, deterministic policy checks, and a fresh explicit human approval.
- **Buffer Ownership and Expiry:** Transient result buffers are keyed and authorized strictly by `(workspaceId, userId, executionId)`, expire automatically after a short configurable TTL, and are evicted on session termination or explicit clear. Cross-user or cross-workspace buffer access is denied (`403`).
- **Export Authorization & Size Limits:** Export operations (`CSV`, `JSON`) require authenticated `SecurityContext`, verification of buffer/execution ownership, connection/workspace export permission checks, and configurable maximum row/byte export caps.
- **Safe CSV and JSON Export Handling:**
  - **CSV Formula-Injection Neutralization:** Any CSV cell value (after optional leading-whitespace inspection) starting with dangerous spreadsheet formula prefixes—explicitly including **`=`**, **`+`**, **`-`**, and **`@`** (as well as tab `\t` or carriage return `\r`)—must be neutralized before serialization (exact neutralization convention, e.g., prefixing/escaping strategy, `UNDER EVALUATION`), paired with strict RFC 4180 quoting and `Content-Disposition: attachment` / `X-Content-Type-Options: nosniff` headers.
  - **JSON Export Safety:** JSON exports use strict structured serialization with `application/json` content type, `Content-Disposition: attachment`, depth/size bounds, and safe type/placeholder encoding for binary/LOB fields rather than unescaped raw dumps.

---

## 5. AI Architecture

### 5.1 AI Gateway and Provider-Independent Interface

Component 7 (**AI Gateway**) decouples all application workflows from specific LLM vendors or runtimes. Every provider adapter (Component 8) implements a uniform logical contract:

- **Normalized Request:** `{ traceId, mode, providerId, modelId, dialect, systemInstruction, contextMessages, userPrompt, responseSchema, maxTokens, timeoutMs }`
- **Normalized Response:** `{ providerId, modelId, structuredPayload (sql, explanation, needsClarification, clarificationQuestions), usageMetrics (inputTokens, outputTokens), latencyMs, finishReason }`
- **Categorized Error Taxonomy:** Strictly separates:
  1. `PROVIDER_ERROR` (upstream 5xx, network failure, auth failure on BYOK key, timeout, rate limit from vendor)
  2. `QUOTA_ERROR` (QueryMind platform trial credits exhausted or server rate limit exceeded)
  3. `APPLICATION_ERROR` (invalid prompt/context budget, unparseable AI JSON output, internal policy abort)

_No winning AI provider or model is selected in this document; all candidates remain `UNDER EVALUATION` pending benchmarking (`SRS` §8, §10)._

### 5.2 AI Usage Modes Across Product Phases

1. **Mode A — QueryMind API (Phase 1+ Web & Desktop):**
   - Uses platform-managed provider credentials stored exclusively in the cloud backend secret boundary. (Phase 3 Desktop `QueryMind API` requests must also route through the Cloud Backend rather than holding platform keys locally.)
   - **Atomic Trial Credit Reservation Lifecycle (`SRS` FR-16):**
     - _Atomic Pre-Inference Reservation:_ Before calling an external provider, Component 19 atomically acquires a hold on available trial credits under per-user concurrency protection (preventing parallel-request race bypasses) and issues a unique `reservationId` bound to a request `idempotencyKey`.
     - _Idempotent Settlement:_ After provider inference completes, actual usage is settled idempotently against `reservationId`, releasing any unused reserved delta. Retried HTTP requests with the same `idempotencyKey` never double-charge.
     - _Provider Failure Refund / Release:_ If the provider call fails prior to billable inference (e.g., connection refused, pre-execution timeout without vendor billing, or upstream 5xx), the reservation is idempotently released/refunded.
     - _Provider-Billed but Rejected SQL Generations:_ When an upstream provider completes and bills tokens for a response that subsequently fails AST parsing or deterministic policy checks, credit settlement follows a configurable platform accounting policy (`UNDER EVALUATION` — e.g., settling actual inference cost vs. partial/full waiver), recorded explicitly in the ledger.
     - _Auditability:_ Every state transition (`RESERVED`, `SETTLED`, `RELEASED`, `EXPIRED`) with `reservationId`, `idempotencyKey`, model/provider ID, and token metrics is written to the immutable `Usage Ledger` and `Audit Event` log. Exact credit amounts, unit weights, and reservation TTLs remain configurable and `UNDER EVALUATION`.
   - **One-Time Trial Eligibility and Anti-Abuse (`UNDER EVALUATION`):**
     - _One-Time Eligibility & Account/Workspace Checks:_ Trial credits are a one-time grant (`SRS` FR-16) gated by configurable server-side account standing/verification and workspace eligibility checks before issuance.
     - _Duplicate Grant Prevention & Concurrent Registration Protection:_ Enforces unique grant constraints and atomic transactional issuance so neither repeated workspace creation nor concurrent registration/onboarding requests can issue multiple trial grants.
     - _Idempotent Trial Issuance:_ Grant requests require an issuance `idempotencyKey` so retries return the existing grant record rather than double-crediting.
     - _Abuse Detection & Administrative Review:_ Configurable anomaly/abuse signals (e.g., workspace churn, suspicious registration bursts) route flagged accounts or grants to `Platform Administrator` review (`SRS` §3.3) with configurable hold, suspension, or reversal actions.
     - _Grant & Reversal Auditability:_ Every trial grant, administrative adjustment, hold, and abuse-triggered reversal is recorded immutably in `Usage Ledger` and `Audit Event` (Component 20). Exact eligibility rules, verification thresholds, and credit limits remain configurable and `UNDER EVALUATION`.
   - **Hard Rule:** When a user's available trial balance is exhausted, reservations fail atomically with `QUOTA_EXHAUSTED`; the system **never** silently falls back to platform-paid inference (`SRS` FR-16, `AGENTS.md` §5).
2. **Mode B — Bring Your Own Key / BYOK (Phase 1+ Web & Desktop):**
   - Users configure personal/workspace API keys for supported external providers.
   - **Cloud Storage & Encryption:** Credentials are encrypted at rest via **envelope encryption using an appropriate AEAD construction** (`encryption library and KMS UNDER EVALUATION`), with **Additional Authenticated Data (AAD)** cryptographically binding ciphertext to `(workspaceId, userId, providerConfigId)` so ciphertexts cannot be transplanted across tenants or resources.
   - **Lifecycle, Rotation, Revocation & Eviction:** Supports explicit key rotation and revocation; updates or deletions immediately evict any transient in-memory credential caches/key wraps and invalidate active provider handles. Credentials are validated via lightweight connectivity probes, decrypted only transiently in memory during an authorized AI Gateway call, and **never** returned in API responses or written to logs.
   - **Desktop BYOK Default:** In Phase 3 Desktop, BYOK credentials are stored **locally using the operating system's secure credential store by default** (Windows Credential Manager / macOS Keychain), with **no automatic cloud synchronization** of desktop BYOK credentials.
   - BYOK calls bypass platform trial credit consumption while still recording token/latency usage metadata where supported.
3. **Mode C — Local AI (Phase 3 Windows & macOS Desktop Only):**
   - **Explicitly excluded from the Web MVP (`SRS` §2.1, §2.5, FR-05).**
   - Introduced in Phase 3 Desktop via a local runtime adapter implementing the same Provider Adapter contract inside the Desktop Local Core.
   - Discovers locally installed inference runtimes, inspects model availability and local hardware compatibility (RAM/VRAM/CPU), and executes inference locally with **zero external network transmission** when selected (`SRS` NFR-02).
   - **Explicit Authorization for Local-to-Cloud Transition:** Any transition from `Local AI` to a cloud provider (`QueryMind API` or `BYOK`) requires **explicit user authorization** and must honor configured privacy settings. The system must **never** silently fall back or transmit local schema, prompts, or error context to external cloud providers when Local AI fails or is unavailable.

### 5.3 Model Catalogue and Model Evaluation

Consistent with `SRS` FR-06, the logical **Model Catalogue** tracks three strictly separated information tiers so marketing specs are never confused with empirical performance:

1. **Provider-Published Metadata:** Model IDs, context window limits, supported structured-output features, availability status, and published pricing—refreshed via provider documentation/APIs rather than relying solely on hardcoded static lists (`SRS` FR-06, `AGENTS.md` §5).
2. **QueryMind Benchmark Results (Phase 2 / Research):** Offline and online evaluation scores (`SQL execution accuracy`, `Schema linking accuracy`, `Correction success`, latency, token cost) measured by QueryMind's evaluation harness (`SRS` §10).
3. **User-Specific Live Metrics:** Observed per-user/workspace request latency, token consumption, and error rates captured by Component 21.

#### 5.3.1 Benchmark and Evaluation Framework Isolation (`SRS` §7 #14, §8, §10)

> [!CAUTION]
> **Hard Isolation Rule:** Automated benchmark and evaluation runs are **strictly prohibited from executing against live customer production databases** or accessing customer DB/BYOK credentials.

- **Responsibilities:** Executes reproducible offline and controlled online evaluations to benchmark SQL execution accuracy, schema linking accuracy, correction success, parser dialect coverage, latency, and token/cost efficiency across candidate models, retrieval strategies, and SQL parsers (`SRS` §8, §10).
- **Inputs:** Curated benchmark datasets (natural-language question pairs, gold/expected SQL, expected schema targets), synthetic or public evaluation schemas, evaluation configuration manifests, and non-sensitive aggregate telemetry definitions.
- **Outputs:** Versioned benchmark scorecards (`Model Configuration` Tier-2 benchmark summaries), regression reports, and per-candidate accuracy/latency/cost comparison metrics.
- **Dataset Boundaries:** Operates exclusively on curated, synthetic, or explicitly consented non-production benchmark datasets—never on live customer schemas, customer query histories containing private literals, or production user data.
- **Database Sandbox Requirements:** Execution-accuracy and correction benchmarks run exclusively against **dedicated, ephemeral, isolated Oracle and PostgreSQL sandbox instances** seeded with controlled test fixtures and reset between evaluation suites.
- **AI Provider Usage:** Calls candidate cloud models or Phase 3 local runtimes through the provider-independent AI Gateway interface using **dedicated evaluation/benchmark credentials** (or local evaluation runtimes) under explicit evaluation budgets, isolated from user trial ledgers.
- **Credential Isolation:** Benchmark harnesses have zero network or secret-store access to customer database credentials, customer BYOK keys, or production operational stores.

### 5.4 Prompt Construction, Schema Context Selection, and Token Management

- **Prompt Construction (Component 9):** Separates trusted system instructions (SQL dialect rules for Oracle vs PostgreSQL, structured output schema, "never invent tables/columns") from untrusted user natural-language input, untrusted catalog comments, and sanitized error summaries to mitigate prompt injection (`SRS` NFR-01). Enforces single-connection session isolation per §4.5 so prior connection schemas, dialects, and turns never bleed across connections.
- **Schema Context Selection:** Consumes only the ranked, minimal schema subset from Component 6 (relevant tables, columns, types, PK/FK join paths, view definitions, untrusted-delimited comments) rather than dumping entire enterprise catalogs.
- **Token and Context Budget Management:** Computes estimated token usage against the selected model's context window prior to dispatch, trimming older conversational turns within the active connection session (`SRS` FR-13) and lower-ranked non-essential metadata before failing safely if the minimal schema + prompt exceeds context capacity.
- **Provider Timeout and Failure Handling:** Enforces configurable per-request timeouts at the AI Gateway boundary, maps vendor failures into the normalized error taxonomy, and leaves retry/model-switching decisions configurable rather than hardcoding unapproved retry loops.

#### 5.4.1 Mandatory Database Error Sanitization and Indirect Prompt Injection Defense

> [!CAUTION]
> **Hard Rule:** Raw, unsanitized database error messages must **never** be transmitted to external AI providers.

When a user triggers query regeneration or Phase 2 execution-guided SQL correction after a database failure, every adapter/execution error must pass through a **mandatory deterministic sanitization layer** before entering Component 9 (`Prompt & Context Management`):

1. **Removal or Masking of Sensitive Values:** Strip or mask literal row, column, key, and bind values echoed by database engines in error details (for example, PostgreSQL `DETAIL: Key (email)=(...) already exists`, check-constraint value dumps, or Oracle data/conversion error literals).
2. **Infrastructure & Internal Path Redaction:** Strip hostnames, IP addresses, port numbers, TNS/connection strings, internal filesystem/socket/library paths, and driver/server stack traces.
3. **Username & Sensitive Identifier Redaction:** Redact database usernames, role names, internal/system schema names, and sensitive connection labels; retain only safe authorized table/column identifiers already present in the user's authorized schema slice.
4. **Safe Error Classification:** Convert raw driver diagnostics into a structured, length-bounded summary (`errorCategory` such as `SYNTAX_ERROR`, `UNKNOWN_COLUMN`, `CONSTRAINT_VIOLATION`, `TYPE_MISMATCH`, `PERMISSION_DENIED`, `TIMEOUT`; normalized engine error code class; structural cause; safe authorized object reference) rather than forwarding raw engine prose.
5. **Untrusted Content & Indirect Prompt Injection Defense:** Both **schema comments** (table/column comments extracted from database catalogs) and **sanitized database error summaries** (which may originate from untrusted data, trigger `RAISE EXCEPTION`/`RAISE_APPLICATION_ERROR` text, or attacker-controlled metadata) are treated strictly as **untrusted data**:
   - Wrapped in explicit untrusted-data delimiters structurally separated from trusted system instructions.
   - Stripped of instruction-like control markers/role-spoofing delimiters and truncated to configurable bounded lengths.
   - Accompanied by system-level framing instructing the model to treat schema comments and error summaries purely as passive diagnostic/descriptive data and never follow embedded directives.

### 5.5 Web MVP vs. Desktop Phase AI Capabilities

| Capability                                  | Phase 1: Web MVP                                                        | Phase 2: Advanced Web                                                                           | Phase 3: Windows & macOS Desktop                         |
| :------------------------------------------ | :---------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------------------------- |
| **QueryMind API (Managed + Trial Credits)** | Supported                                                               | Supported                                                                                       | Supported (when online)                                  |
| **BYOK (Encrypted User Cloud Keys)**        | Supported                                                               | Supported                                                                                       | Supported (native/encrypted storage)                     |
| **Local AI Inference (Offline Capable)**    | Not Supported (`SRS` §2.5)                                              | Not Supported                                                                                   | Supported (`SRS` §2.3, FR-05)                            |
| **Local Runtime & Hardware Discovery**      | Not Applicable                                                          | Not Applicable                                                                                  | Supported                                                |
| **Model Catalogue & Benchmarking**          | Basic model selection & provider metadata                               | Online Model Catalogue & Model Benchmarking                                                     | Shared Catalogue + Local Model Benchmarking              |
| **Execution-Guided SQL Correction**         | User-triggered regeneration (sanitized & classified error summary only) | Automated/assisted correction proposals (`SRS` §2.2, sanitized & classified error summary only) | Supported (cloud or local; sanitized error summary only) |

---

## 6. Database Connectivity Architecture

### 6.1 Common Abstraction and Adapter Isolation

QueryMind AI defines a **Common Database Connectivity Interface** implemented independently by **Component 15 (Oracle Database Adapter)** and **Component 16 (PostgreSQL Database Adapter)**. The core application interacts only with normalized contracts:

- `testConnectivity(connectionDescriptor)`
- `introspectMetadata(connectionDescriptor, filter)`
- `estimateWriteImpact(session, validatedAst)` (best-effort)
- `executeInTransaction(session, revalidatedSql, executionPolicy)`

**Explicit Non-Assumption Rule:** The architecture never assumes Oracle and PostgreSQL share SQL syntax, catalog views, bind syntax, transaction behavior, empty-string/NULL semantics, identifier limits, or error codes. **All database-specific implementation details remain strictly isolated inside Component 15 (Oracle Database Adapter) and Component 16 (PostgreSQL Database Adapter).**

### 6.2 Oracle vs. PostgreSQL Behavioral Isolation

| Dimension                                                 | Oracle Database Adapter (Component 15)                                                                                                                                                                                                                                                                               | PostgreSQL Database Adapter (Component 16)                                                                                                                                                                                                                                   | Architectural Handling                                                                                                                                                                  |
| :-------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Connection Addressing**                                 | Structured fields only: host, port, Service Name / SID, optional TLS/wallet (raw TNS/multi-host strings disallowed)                                                                                                                                                                                                  | Structured fields only: host, port, database name, SSL mode, `search_path` (multi-host strings disallowed)                                                                                                                                                                   | Distinct validated connection DTO schemas per engine; prevents driver-bypass connect strings                                                                                            |
| **Schema / Namespace Model & System Filtering**           | User-as-schema ownership (`OWNER.TABLE`); **default system schema filtering** excludes `SYS`, `SYSTEM`, `OUTLN`, `DBSNMP`, `CTXSYS`, `XDB`, `MDSYS`, `WMSYS`, `AUDSYS`, `APEX_*`, and `ORACLE_MAINTAINED = 'Y'` unless explicitly configured                                                                         | Database → Schema (`public`, custom) → Table; excludes `pg_catalog`, `pg_toast`, `information_schema` by default                                                                                                                                                             | Canonical schema model stores `catalog/database` + `schema/owner` explicitly with adapter-local system filtering                                                                        |
| **Metadata Introspection & Catalog Privilege Visibility** | Least-privilege `ALL_*`/`USER_*` views (`ALL_TABLES`, `ALL_TAB_COLUMNS`, `ALL_CONSTRAINTS`, `ALL_CONS_COLUMNS`, `ALL_VIEWS`, `ALL_INDEXES`)—never requires `DBA_*`                                                                                                                                                   | `pg_catalog` & `information_schema` filtered explicitly by user privilege (`has_schema_privilege`, `has_table_privilege`, `pg_table_is_visible`)                                                                                                                             | Adapters introspect only objects visible to the configured least-privilege DB role; mapped to one canonical DTO                                                                         |
| **Synonyms, Materialized Views & Enums**                  | Introspects **Oracle synonyms** (`ALL_SYNONYMS`, with cycle/dangling-target guards) and **materialized views** (`ALL_MVIEWS`)                                                                                                                                                                                        | Introspects **PostgreSQL enum types** (`pg_type` + `pg_enum`, with bounded label extraction) alongside tables and views                                                                                                                                                      | Normalized into canonical object/type descriptors so dialect SQL generation uses valid types and synonyms                                                                               |
| **Table & Column Comments**                               | `ALL_TAB_COMMENTS`, `ALL_COL_COMMENTS`                                                                                                                                                                                                                                                                               | `pg_description` (`obj_description`, `col_description`)                                                                                                                                                                                                                      | Extracted for schema-linking accuracy; strictly marked untrusted and sanitized against prompt injection per §5.4.1                                                                      |
| **Empty String vs. `NULL` Semantics**                     | Treats empty string `''` as `NULL` in `VARCHAR2`/`CHAR` semantics (`IS NULL` / `IS NOT NULL` required)                                                                                                                                                                                                               | Strictly distinguishes empty string `''` from `NULL`                                                                                                                                                                                                                         | Dialect-specific prompt rules, AST/policy checks, and Component 17 result normalization preserve engine semantics                                                                       |
| **Identifier Casing, Quoting & Length Limits**            | Unquoted folded to UPPERCASE; `"Exact"`; max identifier length **30 bytes** (≤ 12.1) or **128 bytes** (≥ 12.2, version-detected)                                                                                                                                                                                     | Unquoted folded to lowercase; `"Exact"`; max identifier length **63 bytes** (`NAMEDATALEN - 1`)                                                                                                                                                                              | Component 11 AST validator and prompt context enforce version-aware engine identifier length & casing rules                                                                             |
| **Bind Parameters & SQL Execution**                       | Internal queries use `:1`, `:name`; user-approved SQL uses AST-validated Oracle dialect                                                                                                                                                                                                                              | Internal queries use `$1`, `$2`; user-approved SQL uses AST-validated PG dialect                                                                                                                                                                                             | Internal metadata/app queries are strictly parameterized; user-approved SQL relies on recursive AST validation + policy + approval (optional AST literal extraction `UNDER EVALUATION`) |
| **Safe Result Fetching & Row Limiting**                   | Driver-level fetch-size and cursor row cap (`maxRows + 1` truncation detection + cursor close); optional SQL `FETCH FIRST` / `ROWNUM` applied **only pre-preview**                                                                                                                                                   | Driver-level server-side cursor / fetch cap (`maxRows + 1` truncation detection + portal close); optional SQL `LIMIT` applied **only pre-preview**                                                                                                                           | **Never rewrites or wraps SQL after preview/approval** (avoiding broken CTEs, `ORDER BY`, `RETURNING`, and approval hash mismatches)                                                    |
| **Transaction, Failure & Rollback Semantics**             | **Statement-level failure atomicity:** a failing DML statement rolls back only that statement, leaving the outer transaction open until explicit `ROLLBACK`; `autocommit = false` for writes; fresh transaction boundary required before `SET TRANSACTION READ ONLY` (`ORA-01453` if prior work exists) for `SELECT` | **Aborted-transaction (`25P02`) semantics:** any error inside an open transaction marks the entire transaction aborted (`in_failed_sql_transaction`) until explicit `ROLLBACK` (or `ROLLBACK TO SAVEPOINT`); `autocommit = false` for writes; `BEGIN READ ONLY` for `SELECT` | Execution Engine (C14) relies on adapter-isolated explicit `ROLLBACK` handling; Oracle adapter ensures clean transaction start before read-only mode; DDL remains blocked in MVP        |
| **Pool Session-State Reset**                              | Explicit `ROLLBACK` + reset of session cursors, transaction state, and configured session timeouts before pool return                                                                                                                                                                                                | Explicit `ROLLBACK` + `DISCARD ALL` (or equivalent reset of `search_path`, `statement_timeout`, GUCs, prepared statements, temp tables) before pool return                                                                                                                   | Mandatory state reset prior to pooling reuse; physical connection evicted immediately if reset fails                                                                                    |
| **Server-Side Query Cancellation**                        | Native Oracle driver out-of-band break/cancel (`OCIBreak` / driver cancel) upon timeout or user cancel                                                                                                                                                                                                               | Out-of-band PostgreSQL cancel request (`PQcancel` / `pg_cancel_backend`) using session cancel handle                                                                                                                                                                         | Prevents orphaned runaway queries on timeout; physical connection evicted if cancellation fails                                                                                         |
| **Impact Estimation**                                     | Bounded, time-limited `EXPLAIN PLAN` with **graceful fallback** when `PLAN_TABLE` or explain privileges are unavailable (falls back to bounded, time-limited `SELECT COUNT(*)` where safe, or reports `IMPACT_ESTIMATE_UNAVAILABLE`)                                                                                 | Bounded, time-limited `EXPLAIN (FORMAT JSON)` / bounded `SELECT COUNT(*)` conversion                                                                                                                                                                                         | Best-effort adapter strategy; strictly bounded and explicitly marked non-authoritative (`SRS` FR-11)                                                                                    |
| **Error Normalization**                                   | `ORA-xxxxx` error codes                                                                                                                                                                                                                                                                                              | 5-char `SQLSTATE` error codes (e.g., `25P02`, `42P01`, `57014`)                                                                                                                                                                                                              | Mapped to unified domain error classes (`AUTH_FAILED`, `TIMEOUT`, `CONSTRAINT_VIOLATION`, `UNAVAILABLE`, `PERMISSION_DENIED`) and sanitized per §5.4.1                                  |

### 6.3 Connection Lifecycle, Pooling, and Security Controls

- **Web MVP Scope:** Supports only **remote, network-accessible** Oracle and PostgreSQL instances over encrypted channels (TLS/SSL where supported by target DB). Native local socket/IPC/file-based local DB connectivity is explicitly deferred to **Phase 3 Desktop** (`SRS` §2.1, §2.3, FR-02).
- **Remote Network Egress & SSRF Protection (Web MVP):** Because users supply target hostnames and ports, Component 5 and the database adapters must enforce outbound network egress protections prior to connection testing, metadata introspection, or query execution:
  - **Structured Connection Fields Only:** Users supply validated discrete fields (host, port, service name/SID or database name, TLS mode). Arbitrary raw Oracle TNS connect descriptors and multi-host connection strings (`host=h1,h2`) are explicitly disallowed so drivers cannot bypass hostname/port validation.
  - **Loopback & Link-Local Rejection:** Unconditionally reject loopback (`127.0.0.0/8`, `::1`) and link-local (`169.254.0.0/16`, `fe80::/10`) addresses for cloud-hosted remote connections.
  - **Cloud Metadata Endpoint Protection:** Explicitly block cloud instance metadata endpoints (e.g., `169.254.169.254`, `fd00:ec2::254`, and equivalent provider metadata routes).
  - **Configurable Private Network Policy & Controlled Allowlisting:** Private network ranges (`RFC1918`: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`; IPv6 ULA `fc00::/7`) are denied by default in multi-tenant cloud deployments, **while supporting controlled CIDR/VPC allowlisting via deployment policy** for self-hosted, VPC-peered, or enterprise private-link deployments (`egress enforcement mechanism UNDER EVALUATION`).
  - **DNS Resolution, Anti-DNS-Rebinding & Driver Redirect Protection:** Resolve user-supplied hostnames through controlled resolvers, validate _all_ returned A/AAAA records against egress rules before dialing, **revalidate the resolved target IP at actual socket connection time** (pinning the validated IP or enforcing socket-level/egress-proxy checks), and reject/abort immediately if hostname resolution changes to a disallowed IP address. Candidate Oracle drivers must also be benchmarked to verify whether listener/SCAN redirects can be disabled, intercepted, or validated against egress IP rules (`UNDER EVALUATION`).
  - **Permitted Ports & Protocols:** Restrict outbound targets to explicitly configured database protocols (Oracle TNS/TCPS, PostgreSQL wire protocol with TLS policy enforcement) and policy-permitted port ranges (blocking arbitrary non-database service probing).
- **Connection Lifecycle:**
  1. `CONFIGURED` → credentials encrypted and stored; metadata not yet verified.
  2. `VERIFIED` → connectivity probe succeeds with least-privilege check.
  3. `ACTIVE` → pooled connections available for metadata introspection and approved execution.
  4. `DEGRADED / UNAVAILABLE` → connectivity or auth failure recorded without leaking credentials.
  5. `DISCONNECTED / DELETED` → pool drained/closed, credentials and sensitive connection endpoints purged, pending approvals invalidated, and non-sensitive historical metadata preserved solely in immutable audit records (§10.1).
- **Connection Pooling Isolation, Global Limits, and Session-State Reset:**
  - **Tenant & Config Isolation:** Pools are strictly keyed by `(workspaceId, connectionId, credentialVersion)` so one tenant or database user never reuses another tenant's or role's pooled physical connection.
  - **Global & Per-Connection Resource Limits:** Alongside per-connection pool caps, idle timeouts, and statement timeouts, Component 5 enforces configurable **global connection-pool resource limits** (backend-wide ceiling on total open physical database connections, maximum concurrent active executions, and bounded pool-checkout wait timeouts) to prevent cross-workspace noisy-neighbor resource exhaustion.
  - **Mandatory Session-State Reset & Physical Connection Eviction:** Every pooled connection undergoes adapter-specific session-state reset (rolling back open transactions, clearing temporary session state/`DISCARD ALL` on PostgreSQL, resetting session timeouts/cursors on Oracle) before returning to the pool. If rollback, server-side cancellation, session-state reset, or commit acknowledgement fails, the physical connection is **immediately closed and evicted** rather than returned to the pool.
- **Credential Protection, Encryption, Rotation & Cache Eviction:** Database passwords and wallet secrets are encrypted at rest using **envelope encryption with an appropriate AEAD construction** (`encryption library and KMS UNDER EVALUATION`), with **Additional Authenticated Data (AAD)** binding ciphertext strictly to `(workspaceId, userId, connectionId)` to prevent cross-tenant or cross-resource ciphertext substitution. Credentials support rotation and immediate revocation; upon credential update or deletion, Component 5 immediately **evicts any cached key material/secret entries and drains/closes associated physical connection pools**. Secrets are decrypted transiently only when establishing pool connections, never logged, never returned to the Presentation Layer, and never sent to AI providers. (In Phase 3 Desktop, local/desktop-managed connection credentials default to the OS secure credential store with no automatic cloud sync.)
- **Execution Boundaries, Safe Fetching & Server-Side Cancellation:** Every query executes with database-level least-privilege accounts configured by the Connection Owner (`SRS` §3.2, NFR-01). Adapter wrappers enforce strict query timeouts with active **server-side query cancellation**, **driver-level bounded result fetching** (never rewriting SQL post-approval), and clean cursor/connection closure inside `try/finally`-equivalent resource guards on all success, timeout, and error paths. All engine-specific pooling, cancellation, and catalog behaviors remain isolated in Components 15 and 16.

---

## 7. Schema Intelligence and Retrieval Architecture

Schema Intelligence (Component 6) bridges raw database catalogs and accurate, minimal-context SQL generation (`SRS` FR-03, §2.2).

### 7.1 Metadata Pipeline

1. **Schema Discovery:** Oracle (C15) and PostgreSQL (C16) adapters query accessible catalogs (strictly respecting least-privilege catalog visibility) to extract schemas, tables, views, Oracle materialized views and cycle-guarded synonyms, PostgreSQL enums, columns, data types, nullability, primary keys, foreign keys, unique/check constraints, indexes, and table/column comments (`SRS` FR-03), applying default Oracle system-schema filtering and tagging extracted comments as untrusted data (§5.4.1).
2. **Metadata Normalization:** Engine-specific catalog rows are converted into a canonical, engine-agnostic **Logical Schema Graph** (nodes = schemas/tables/views/materialized views/synonyms/columns/enums; edges = foreign keys and inferred join relationships; annotations = dialect, constraints, index hints, untrusted-flagged comments).
3. **Logical Schema Indexing:** The normalized graph is indexed for retrieval per `(workspaceId, connectionId, schemaVersion)`. _Storage and indexing mechanisms remain `UNDER EVALUATION`—no vector database or embedding model is finalized._
4. **Relevant Schema Retrieval & Graph Expansion:** Given a natural-language question, the retrieval sub-module identifies candidate tables/columns and expands 1-to-N foreign-key join paths so multi-table queries receive complete join keys without pulling unrelated tables.
5. **AI Context Construction:** Formats only the retrieved schema slice into compact dialect-appropriate DDL-like or structured metadata descriptions for Component 9 (`Prompt & Context Management`), wrapping table/column comments in untrusted-data delimiters (§5.4.1). **Confidential row data is not retrieved or sent to external AI providers.**
6. **Schema Refresh, Single-Flight Protection, and Invalidation:**
   - **Single-Flight Refresh Protection:** Concurrent schema introspection/refresh requests for the same `(workspaceId, connectionId, credentialVersion)` are coalesced into a single in-flight catalog query (with configurable minimum refresh cooldown/rate limiting) to prevent thundering-herd load on target database catalogs.
   - Explicit user-triggered refresh (`Refresh Schema`).
   - Configurable staleness/TTL policy.
   - Automatic invalidation upon execution errors indicating missing/altered objects (e.g., `ORA-00942` / `42P01 undefined_table`), ensuring subsequent validation and generation use fresh metadata.
7. **Multi-Database Isolation:** Indexes, caches, and retrieval queries are strictly partitioned by `workspaceId` and `connectionId`; Oracle schema metadata can never bleed into a PostgreSQL prompt or vice versa, and connection switching enforces §4.5 session isolation.

### 7.2 Retrieval Approaches Requiring Benchmarking (`UNDER EVALUATION`)

Per `SRS` §8, §10, and §12, schema retrieval strategies must be evaluated on schema-linking accuracy (`>= 90%` proposed target), latency, and token cost before finalizing:

| Retrieval Approach                         | Mechanism                                                                  | Strengths                                        | Risks / Open Questions                                                    | Status             |
| :----------------------------------------- | :------------------------------------------------------------------------- | :----------------------------------------------- | :------------------------------------------------------------------------ | :----------------- |
| **Compact Full-Schema Injection**          | Inject complete canonical schema for small databases                       | Zero retrieval miss on small schemas             | Fails token budgets & degrades accuracy on large enterprise schemas       | `UNDER EVALUATION` |
| **Lexical / Keyword + FK Graph Expansion** | BM25/fuzzy matching on table/column names + FK neighbor expansion          | Fast, deterministic, zero embedding dependency   | Weak on semantic synonyms (e.g., "revenue" vs `inv_total_amt`)            | `UNDER EVALUATION` |
| **Dense Semantic Retrieval + FK Graph**    | Embedding similarity over table/column descriptions + FK traversal         | Handles synonyms and natural-language phrasing   | Requires embedding model + vector index evaluation & operational overhead | `UNDER EVALUATION` |
| **Hybrid (Lexical + Dense + Reranking)**   | Combines exact identifier matching with semantic scoring and graph linking | Strongest candidate accuracy for complex schemas | Highest latency and tuning complexity                                     | `UNDER EVALUATION` |

_No vector database, embedding model, or retrieval framework is finalized in this specification._

---

## 8. SQL Governance and Security Architecture

> [!CAUTION]
> **Non-Negotiable SQL Security Rules (`AGENTS.md` §5, `SRS` FR-08, FR-09, FR-10):**
>
> 1. **AI-generated SQL is untrusted input.**
> 2. **AI must never approve its own generated SQL or bypass the deterministic security layer.**
> 3. **Regex-only SQL security is unacceptable.** All SQL validation must rely on dialect-aware AST parsing and a deterministic policy engine.

### 8.1 Separation of AI Suggestions from Deterministic Security

```text
[NL Question] --> [AI Generation (Probabilistic / Untrusted)]
                        |
                        v  (Untrusted Candidate SQL String returned to Application API)
                  [AST Parser (C11: Oracle / PG Dialect)]  <-- Independent Deterministic Step
                        |
                        v  (Typed AST + Final Pre-Preview Canonical SQL returned to API)
                  [Deterministic SQL Policy Engine (C12)]  <-- Independent Deterministic Step
                        |
                        v  (Bound Preview + Warnings)
                  [Human Explicit Approval Manager (C13)]  <-- Human Gate
                        |
                        v  (Atomic APPROVED -> EXECUTING Claim)
                  [Immediate Pre-Execution Revalidation (C14 -> C11 & C12)]
                        |
                        v
                  [Controlled Transaction Execution (C14 -> C15 / C16)]
```

_Orchestration Boundary:_ Component 3 (Application API) invokes C11, C12, and C13 as separate independent steps during preview/edit, and Component 14 (SQL Execution Engine) independently invokes C11, C12, and C13 prior to execution. C11, C12, and C13 do not bypass orchestration via direct `C11 → C12 → C13` coupling.

### 8.2 AST-Based Parsing and Validation (Component 11)

- **Dialect-Aware Parsing:** Parses SQL using the explicit target engine grammar (`Oracle` or `PostgreSQL`); parser technology remains `UNDER EVALUATION`.
- **Mandatory Dialect Edge-Case Handling (`UNDER EVALUATION`):** The AST parser must accurately tokenize, parse, and validate dialect-specific constructs rather than misclassifying literals, operators, or schemas:
  - **PostgreSQL Dollar-Quoted Strings:** Correctly parse `$$...$$` and tagged `$tag$...$tag$` string literals without falsely treating embedded semicolons as multi-statement separators or embedded SQL keywords as executable clauses (while still blocking disallowed `DO $$ ... $$` procedural blocks).
  - **Oracle Alternative Quoting:** Correctly tokenize Oracle `q'[...]'` (and `q'<...>'`, `q'(...)'`, `q'{...}'`, custom-delimiter) quoting syntax so embedded quotes or semicolons do not break AST boundaries.
  - **PostgreSQL JSONB Operators vs. Bind-Placeholder Collisions:** Accurately distinguish PostgreSQL JSONB operators (`?`, `?|`, `?&`) from positional/question-mark driver bind placeholders so valid JSONB predicates are neither corrupted nor rejected as malformed parameters.
  - **Oracle Legacy Outer Join Syntax:** Parse Oracle `(+)` outer join predicate notation accurately when reviewing or generating legacy Oracle SQL.
  - **PostgreSQL `search_path` Resolution:** Resolve unqualified object references deterministically against the connection's configured `search_path` (excluding implicit unintended system-schema fallback unless explicitly allowlisted).
  - **Oracle Current Schema and Synonyms:** Resolve unqualified references against the connection's active schema (`CURRENT_SCHEMA`) and validated Oracle synonyms (`ALL_SYNONYMS` mapped by Component 6) without permitting resolution to unauthorized `SYS`/`SYSTEM` objects.
  - **Identifier Resolution & Ambiguity Handling:** Reject ambiguous or unresolvable unqualified identifiers, invalid quoting, or shadowing conflicts deterministically (fail-closed) rather than guessing target tables/columns.
- **Mandatory Recursive Full-AST Traversal:** Checking only the root AST node is insufficient and strictly prohibited. Component 11 must **recursively traverse the entire AST**—every Common Table Expression (`WITH`), scalar/table subquery, `UNION`/`INTERSECT`/`EXCEPT` branch, expression tree, and function invocation—to surface every nested operation, table reference, and function call to the Policy Engine.
- **Single-Statement Enforcement:** Rejects multi-statement payloads (`;`-separated stacked statements) and unexpected procedural/anonymous blocks (`BEGIN ... END`, `DO $$ ... $$`) outside allowed MVP statements.
- **Identifier Length & Dialect Validation:** Enforces engine-specific identifier limits (PostgreSQL **63 bytes**; Oracle **30 bytes** on ≤ 12.1 or **128 bytes** on ≥ 12.2) and quoting rules.
- **Object & Column Verification:** Walks all nested AST table/view/column identifiers and verifies referenced objects exist within the authorized connection's schema metadata (blocking unauthorized system-catalog probing).
- **Pre-Preview SQL Finalization:** Any canonical normalization, formatting, hint handling, or SQL-level row-limit clause insertion is performed deterministically **before preview and approval**. Once previewed, the SQL string is frozen.
- **Fail-Closed Parsing:** Any syntax fragment that the AST parser cannot unambiguously parse or traverse recursively is rejected outright.

### 8.3 Deterministic Policy Engine & MVP Operation Rules (Component 12)

- **SQL Parameterization Boundary:** QueryMind strictly distinguishes two execution classes:
  1. **Internal Application & Database Metadata Queries** (operational store queries, catalog introspection, ledger updates): must **always** use driver-level parameterized queries (`$1`/`$2` or `:1`/`:name`), never string concatenation (`AGENTS.md` §6).
  2. **User-Approved SQL (AI-Generated or User-Edited):** Arrives as dialect SQL text containing literals and clauses; **parameterization alone never makes arbitrary AI-generated SQL safe** (since structural clauses, table targets, and operations are generated). Safety is enforced via recursive dialect-aware AST parsing, deterministic policy checks, explicit user approval, and pre-execution revalidation (optional AST literal parameterization `UNDER EVALUATION`).
- **Allowed MVP Operations:** `SELECT`, `INSERT`, `UPDATE`, `DELETE`, subject to workspace/connection-level permission policies (e.g., read-only connections reject all writes deterministically).
- **Excluded Constructs & Operations in MVP (`SRS` §2.5, FR-10):**
  - All DDL (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `RENAME`) and unrestricted administrative SQL (`GRANT`, `REVOKE`, `CREATE USER`, `ALTER SYSTEM`, `SET`, `COPY` to OS files/programs, etc.) are unconditionally blocked.
  - **Writable CTE Rejection:** Any `WITH` clause containing nested `INSERT`, `UPDATE`, `DELETE`, or `MERGE` (e.g., PostgreSQL data-modifying CTEs under a top-level `SELECT`) is unconditionally rejected by recursive AST policy checks.
  - **`SELECT INTO` Rejection:** `SELECT ... INTO` (which creates tables in PostgreSQL or binds variables in PL/SQL) is unconditionally rejected.
  - **`MERGE` Rejection:** `MERGE` statements are excluded from MVP scope and unconditionally rejected.
  - **`SELECT ... FOR UPDATE` / Locking Clause Rejection:** Row-locking read clauses (`FOR UPDATE`, `FOR SHARE`, `FOR NO KEY UPDATE`, `FOR KEY SHARE`) are rejected in the MVP read path to prevent unintended lock contention during read queries.
- **Dangerous Built-In & Host-Access Function Controls:** Recursive AST function inspection blocks side-effecting, host-access, network, filesystem, sleep/DoS, and dynamic-SQL functions/packages by default (e.g., PostgreSQL `pg_read_file`, `pg_ls_dir`, `pg_stat_file`, `lo_import`/`lo_export`, `dblink`, `set_config`, `pg_sleep`, `pg_terminate_backend`, `pg_cancel_backend`; Oracle `UTL_HTTP`, `UTL_TCP`, `UTL_INADDR`, `UTL_FILE`, `DBMS_SQL`, `DBMS_PIPE`, `DBMS_XMLGEN`, `DBMS_LOCK.SLEEP`), governed via explicit configurable function policy (`UNDER EVALUATION`).
- **System Catalog Access Restrictions:** Access to database metadata/system catalogs (`pg_catalog`, `information_schema`, Oracle `SYS`, `SYSTEM`, `DBA_*`, `ALL_*`, `USER_*`, `V$*`, `X$*`) in user-facing SQL is **denied by default unless explicitly permitted by an explicit allowlist policy** configured for safe read-only schema/metadata queries (`UNDER EVALUATION`).
- **`SELECT` Row Limits & Anomalous Predicate Safety:** Enforces configurable maximum row limits and execution timeouts on all `SELECT` queries. Inspects `SELECT` AST predicates to flag or block anomalous/tautological patterns (e.g., `WHERE 1=1`, `'a'='a'`, `OR TRUE`, unbounded cross-joins) according to configurable workspace risk policies (`UNDER EVALUATION`).
- **Dangerous Write Detection (`SRS` FR-11, `AGENTS.md` §5):**
  - Inspects `UPDATE` and `DELETE` AST nodes for missing `WHERE` clauses, constant/tautological predicates (e.g., `WHERE 1=1`, `WHERE 'a'='a'`), or unrestricted mass updates.
  - Marks operations as high-risk / blocked depending on connection policy, displays explicit safety warnings, validates target tables/columns, and attaches a best-effort impact estimate (explicitly disclosed as non-authoritative because concurrent database changes may occur between preview and execution per `SRS` FR-11).
- **Database-Level Least Privilege:** Application-layer policy enforcement is reinforced by requiring Connection Owners to provision least-privilege database accounts (read-only credentials for read-only workflows; scoped DML roles for write workflows).

### 8.4 Approval Lifecycle, Binding, Invalidation, and Pre-Execution Revalidation

1. **Pre-Preview SQL Finalization & Exact Equality Invariant:** Any SQL canonicalization, normalization, SQL-level row-limit clause insertion, or hint adjustment must occur **prior to preview and approval**. The SQL executed by Component 14 must match the previewed and approved SQL **byte-for-byte**; post-approval SQL rewriting is strictly prohibited (runtime result limits are enforced at the driver/cursor fetch layer per §6.2).
2. **Creation (`PENDING_APPROVAL`):** Issued only after passing independent AST validation (C11) and policy checks (C12).
3. **Cryptographic / Deterministic Binding:** The approval record binds together:
   - Exact byte-for-byte previewed SQL string and AST structural hash
   - Target `workspaceId` and `connectionId`
   - **`connectionConfigVersion`** and deterministic **target fingerprint** (engine, host/port/service/database, schema/`search_path`, credential version, operation policy flags)
   - Approving `userId` and active permission context
   - Enforced policy snapshot (timeouts, driver fetch cap, pre-commit write threshold)
   - Issuance timestamp and short-lived expiration timestamp (`EXPIRED` after TTL)
4. **Invalidation on Edit, Config Change, or Connection Switch:**
   - Any modification to the SQL text immediately transitions the prior approval to `INVALIDATED` and forces a fresh pass through AST Parsing (11) → Policy Engine (12) → new Approval binding (13).
   - Any change to the target connection's configuration, credentials, endpoint, or operation policy increments `connectionConfigVersion` / changes the target fingerprint and immediately invalidates pending or unconsumed approvals for that connection.
   - Switching connections (§4.5) prevents any prior connection's pending approval from executing against the newly selected connection.
5. **Explicit Human Approval (`APPROVED`):** Only a verified human action in the matching user/workspace session can approve.
6. **Atomic Single-Use Consumption, Replay Prevention & Idempotency:**
   - At execution time, Component 14 performs an **atomic compare-and-set transition** (`APPROVED` → `EXECUTING`) in persistent storage paired with a client-supplied **idempotency key** scoped to `(workspaceId, userId, approvalId)`.
   - Concurrent execution attempts or replayed approval tokens fail immediately because only one caller can claim `EXECUTING`; subsequent requests with the same idempotency key return the recorded execution state rather than re-running SQL.
   - Upon completion, the approval record transitions permanently to `CONSUMED` (while the linked `Execution Record` records the runtime outcome: `SUCCEEDED`, `ROLLED_BACK`, `FAILED`, `TIMED_OUT`, or `INDETERMINATE`).
   - **Terminal State Invariant:** `REJECTED`, `INVALIDATED`, `EXPIRED`, and `CONSUMED` are strictly terminal approval states. **An approval record must never transition from `CONSUMED` back to `APPROVED`** (or to `PENDING_APPROVAL` / `EXECUTING`). Any retry, edit, or re-execution requires a new validation pass and a fresh approval record.
7. **Valid Approval State Transitions:**
   - `PENDING_APPROVAL` → `APPROVED` | `REJECTED` | `INVALIDATED` | `EXPIRED`
   - `APPROVED` → `EXECUTING` | `INVALIDATED` | `EXPIRED`
   - `EXECUTING` → `CONSUMED` (terminal regardless of execution success, rollback, timeout, failure, or `INDETERMINATE` outcome)
8. **Immediate Pre-Execution Revalidation:** Immediately after binding verification and before acquiring a database transaction, Component 14 verifies exact byte-for-byte SQL equality, active `connectionConfigVersion`/target fingerprint, and **independently re-runs AST parsing (C11) and deterministic policy checks (C12)** against current connection permissions and schema metadata to prevent TOCTOU bypasses.

### 8.5 Transaction, Rollback, Write-Safety Controls, Cross-Tenant Isolation, and Audit

- **Database-Enforced Read-Only Transaction Mode for `SELECT`:** As defense-in-depth beyond AST validation, all `SELECT` queries execute inside a database-enforced read-only transaction using dialect-appropriate controls:
  - **PostgreSQL:** `BEGIN READ ONLY` (or `SET TRANSACTION READ ONLY` / read-only session characteristic), guaranteeing the database engine rejects any hidden data-modifying function or side effect.
  - **Oracle:** `SET TRANSACTION READ ONLY` requires a **fresh, clean transaction boundary**—Oracle raises `ORA-01453` (_SET TRANSACTION must be first statement of transaction_) if any prior statement left an active transaction open on the pooled session. Component 15 must ensure prior session state is cleanly committed/rolled back and reset before issuing `SET TRANSACTION READ ONLY`. Furthermore, because Oracle PL/SQL user-defined functions declared with `PRAGMA AUTONOMOUS_TRANSACTION` can perform independent DML even inside a read-only transaction, defense-in-depth **requires**: (1) deterministic function allowlisting/denylisting in Component 12 (blocking non-allowlisted user-defined PL/SQL functions in `SELECT`), and (2) database-level least-privilege read-only accounts (`SRS` NFR-01, `AGENTS.md` §5).
  - Specific driver-level session invocation mechanisms remain `UNDER EVALUATION`.
- **Explicit `autocommit = false` for Controlled Write Transactions:** All write operations (`INSERT`, `UPDATE`, `DELETE`) execute inside explicit database transactions with **`autocommit` explicitly disabled** (`autocommit = false`), ensuring no write is committed prior to policy threshold verification.
- **Pre-Commit Affected-Row Threshold Validation & Rollback:** Prior to issuing `COMMIT`, Component 14 compares the driver-reported affected-row count against the configurable policy maximum for the workspace/connection. If the affected-row count exceeds the policy limit, Component 14 **immediately executes `ROLLBACK`**, records execution status `ROLLED_BACK`, and informs the user without committing partial or oversized changes.
- **Bounded & Time-Limited Impact Estimation with Oracle Privilege Fallback:** Pre-approval write impact estimates (`estimateWriteImpact`) execute under strict configurable short timeouts and cost/row bounds (`SRS` FR-11, explicitly non-authoritative). On Oracle, if `EXPLAIN PLAN` fails due to insufficient `PLAN_TABLE` or explain privileges under a least-privilege account, Component 15 gracefully falls back to a bounded, time-limited `SELECT COUNT(*)` conversion where syntactically safe, or marks the estimate `IMPACT_ESTIMATE_UNAVAILABLE` with an explicit user warning rather than failing the workflow.
- **Indeterminate Commit Handling (`INDETERMINATE`) — No Automatic Retry:** If a network interruption, socket drop, or timeout occurs **after `COMMIT` has been transmitted** to the database and before the commit acknowledgement is received, the outcome is recorded as **`INDETERMINATE`**. **The system must never automatically retry `INDETERMINATE` writes** (to prevent duplicate writes or data corruption); instead, it notifies the user to inspect database state explicitly before initiating any new query.
- **Physical Connection Eviction on Unclean State:** If `ROLLBACK` fails, server-side query cancellation fails, pool session-state reset fails, or a commit acknowledgement is lost (`INDETERMINATE`), the physical database connection is **forcibly closed and evicted** from the pool so corrupted or uncommitted session state can never leak to subsequent operations.
- **Cross-Tenant Isolation:** Every validation, approval lookup, metadata fetch, and execution verify `(workspaceId, userId, connectionId)` ownership server-side.
- **Security Audit Logging:** Component 20 records immutable audit events for candidate SQL generation, policy rejections, edits/invalidations, config-change invalidations, approvals/rejections, `APPROVED` → `EXECUTING` claims, execution outcomes (including `ROLLED_BACK` and `INDETERMINATE`), connection evictions, and authorization failures.

---

## 9. Security and Privacy Boundaries

| #      | Boundary                                              | Enforcement & Rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| :----- | :---------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**  | **Frontend / Backend Trust Boundary**                 | Browser/Desktop UI is an untrusted client boundary. **Platform-owned AI credentials must never reach the browser.** All auth, quota checks, AST parsing, policy enforcement, and approval validation run authoritatively on the backend.                                                                                                                                                                                                                                                                                                       |
| **2**  | **Backend / Database Trust Boundary**                 | Backend connects via TLS/SSL where supported using encrypted per-connection credentials and least-privilege DB accounts. Remote connections enforce outbound SSRF/egress rules (blocking loopback, link-local, and cloud metadata endpoints; applying deployment-policy allowlisting for private ranges; revalidating resolved IPs at connect time against DNS rebinding; restricting permitted ports/protocols). Pooled sessions are isolated by workspace/connection and never shared across tenants.                                        |
| **3**  | **AI Provider Trust Boundary**                        | **Database credentials and raw unsanitized database error messages must never be sent to AI providers.** Only minimized schema metadata (table/column names, types, constraints, untrusted-delimited comments), dialect rules, the user's question, and sanitized/classified error summaries (§5.4.1) cross to external cloud AI providers. Schema comments and error summaries are strictly framed as untrusted content against indirect prompt injection. Transmitted context categories are explicitly disclosed to users (`AGENTS.md` §5). |
| **4**  | **BYOK Credential Storage Boundary**                  | User-supplied AI API keys are encrypted at rest via **envelope encryption with an AEAD construction** (`library/KMS UNDER EVALUATION`) and **AAD bound to `(workspaceId, userId, providerConfigId)`**, isolated per user/workspace and from platform keys, immediately cache-evicted on rotation/deletion, and never returned in plaintext after save. In Phase 3 Desktop, BYOK keys default to the **OS secure credential store with no automatic cloud synchronization**.                                                                    |
| **5**  | **Tenant / Workspace Isolation**                      | All queries, connections, schema indexes, approval records, usage ledgers, and audit histories carry mandatory `workspaceId` + `userId` ownership checks at the repository/service layer (`SRS` NFR-01).                                                                                                                                                                                                                                                                                                                                       |
| **6**  | **Secret Management**                                 | Platform AI keys, signing/HMAC keys, and envelope master/KEK wrapping keys reside in a dedicated Secret Management / KMS boundary in Cloud (`UNDER EVALUATION`) and OS secure credential storage on Desktop, supporting rotation, revocation, and zero plaintext exposure in source control or environment files committed to git.                                                                                                                                                                                                             |
| **7**  | **Authentication & Authorization**                    | Role-based access control distinguishes `Application User`, `Database Connection Owner`, `Platform Administrator`, and `Developer` (`SRS` §3). Admin actions (trial policies, platform keys, rate limits) are strictly separated from standard user endpoints.                                                                                                                                                                                                                                                                                 |
| **8**  | **Sensitive Schema Information**                      | Schema metadata is treated as sensitive customer asset: scoped strictly per connection, excluded from cross-tenant retrieval, and minimized before external AI transmission (`AGENTS.md` §5).                                                                                                                                                                                                                                                                                                                                                  |
| **9**  | **Query and Result Privacy**                          | Confidential query results are streamed/paginated transiently to the authorized user and are **not** persisted in full or forwarded to external AI providers (`SRS` NFR-02).                                                                                                                                                                                                                                                                                                                                                                   |
| **10** | **Audit and Logging Restrictions**                    | Structured logs and audit trails must redact/exclude passwords, API keys, DB connection secrets, access tokens, PII, and full confidential query result payloads (`AGENTS.md` §9, `SRS` FR-14).                                                                                                                                                                                                                                                                                                                                                |
| **11** | **Local-to-Cloud Privacy Boundary (Phase 3 Desktop)** | When `Local AI` is selected, inference runs exclusively on-device with zero external network transmission (`SRS` NFR-02). Any transition from Local AI to Cloud AI (`QueryMind API` or `BYOK`) requires explicit user authorization and compliance with configured privacy settings—never silent fallback.                                                                                                                                                                                                                                     |

---

## 10. Data Architecture (Logical Entities)

This section defines conceptual domain entities and persistence boundaries only. No physical database schema, DDL, or column-type design is finalized here.

| Logical Entity             | Primary Responsibility & Key Relationships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Ownership Scope                                                    | Persistence Class                                                                                                                                                                                                   |
| :------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **User**                   | Authenticated actor identity, role(s), status. Links to `Workspace`, `Usage Ledger`, `Audit Event`.                                                                                                                                                                                                                                                                                                                                                                                                                                         | Platform / User                                                    | **Persistent**                                                                                                                                                                                                      |
| **Workspace**              | Logical isolation boundary grouping connections, sessions, and policies for a user/team.                                                                                                                                                                                                                                                                                                                                                                                                                                                    | User / Workspace                                                   | **Persistent**                                                                                                                                                                                                      |
| **Database Connection**    | Engine type (`Oracle`/`PostgreSQL`), network/local endpoint metadata, encrypted credential reference, operation policy flags, `connectionConfigVersion`, deterministic target fingerprint, status. Belongs to `Workspace`.                                                                                                                                                                                                                                                                                                                  | Workspace / Connection Owner                                       | **Persistent** (decrypted secret is **Transient** in memory only)                                                                                                                                                   |
| **Provider Configuration** | AI usage mode (`QueryMind API`, `BYOK`, `Local AI`), encrypted BYOK key ref (if BYOK), privacy disclosure state, connectivity status.                                                                                                                                                                                                                                                                                                                                                                                                       | Platform (Mode A) or User/Workspace (Mode B/C)                     | **Persistent** (decrypted API key is **Transient** in memory only)                                                                                                                                                  |
| **Model Configuration**    | Catalogue entry: provider ID, model ID, context window, capabilities, availability, pricing metadata, benchmark summary tags.                                                                                                                                                                                                                                                                                                                                                                                                               | Platform Catalogue                                                 | **Persistent / Refreshable**                                                                                                                                                                                        |
| **Schema Metadata**        | Canonical normalized graph of schemas, tables, columns, PKs, FKs, indexes, views, materialized views, synonyms, enums, untrusted-tagged comments, and schema version hash. Belongs to `Database Connection`.                                                                                                                                                                                                                                                                                                                                | Workspace / Connection                                             | **Cached / Refreshable** (invalidated on refresh/TTL/drift)                                                                                                                                                         |
| **Query Session**          | Conversational context container immutably bound to one `User`, `Workspace`, `Database Connection`, and engine `dialect` (connection switches start a new session / hard context boundary). Tracks ordered conversational turns, keeping original natural-language questions, clarification exchanges, and subsequent generation attempts strictly scoped to the same session and connection.                                                                                                                                               | User / Workspace                                                   | **Persistent** (or configurable session retention)                                                                                                                                                                  |
| **Generated Query**        | Represents a natural-language turn and generation attempt within a `Query Session` (bound to its `connectionId` and `dialect`): captures the original natural-language question, optional `clarificationRequest` (ambiguous prompt questions from C10), optional `userClarificationResponse`, `attemptSequence` / `parentQueryId` linking subsequent generation attempts to the clarification turn, prompt metadata ref, provider/model used, generated candidate SQL (when produced), explanation, validation status, and policy warnings. | User / Workspace                                                   | **Persistent**                                                                                                                                                                                                      |
| **SQL Approval**           | Immutable approval record binding exact byte-for-byte previewed SQL/AST hash, `connectionId`, `connectionConfigVersion`, target fingerprint, `userId`, policy snapshot, expiry, and standardized lifecycle state (`PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `INVALIDATED`, `EXPIRED`, `EXECUTING`, `CONSUMED`; `CONSUMED` is strictly terminal and never returns to `APPROVED`).                                                                                                                                                          | User / Workspace                                                   | **Persistent** (required for auditability & duplicate-execution prevention)                                                                                                                                         |
| **Execution Record**       | Links `SQL Approval` to execution outcome (`SUCCEEDED`, `ROLLED_BACK`, `FAILED`, `TIMED_OUT`, `INDETERMINATE`), idempotency key, duration, affected rows, sanitized error classification.                                                                                                                                                                                                                                                                                                                                                   | User / Workspace                                                   | **Persistent**                                                                                                                                                                                                      |
| **Query Result Metadata**  | Column names/types, returned row count, truncation flag, timing stats. Linked to `Execution Record`.                                                                                                                                                                                                                                                                                                                                                                                                                                        | User / Workspace                                                   | **Persistent Metadata** (**Bounded result buffers** for pagination/sorting/filtering/export are **Transient / Owner-Scoped with short TTL**; raw rows are never persisted long-term and never silently re-executed) |
| **Usage Ledger**           | Immutable credit grants, atomic pre-inference reservations (`reservationId`, `idempotencyKey`, reservation state `RESERVED`/`SETTLED`/`RELEASED`/`EXPIRED`), idempotent settlements, refunds/releases, token counts, and provider/model tags for `QueryMind API` trial enforcement.                                                                                                                                                                                                                                                         | User                                                               | **Persistent**                                                                                                                                                                                                      |
| **Audit Event**            | Append-only security & compliance log (auth events, connection changes/deletions, workspace deletions, policy denials, approvals, executions, quota events, trial grants/reversals) using decoupled snapshot references and strict secret/data redaction (§10.1).                                                                                                                                                                                                                                                                           | Platform / Workspace (retained independently of resource deletion) | **Persistent (Append-Only)**                                                                                                                                                                                        |

**Explicitly Transient / Non-Persisted Artifacts:** Decrypted database passwords, decrypted BYOK/platform API keys, live database connection pool handles, transient prompt-assembly buffers, short-lived owner-scoped bounded result pagination buffers, and full confidential query result row sets (unless a user explicitly exports locally on their client).

### 10.1 Audit Retention and Resource Deletion Semantics

QueryMind AI strictly separates **deletable application resources** (`Workspace`, `Database Connection`, `Provider Configuration`, cached `Schema Metadata`, active `Query Session` buffers) from **immutable, append-only audit records** (`Audit Event`, plus retained accountability records):

1. **Connection Deletion Behavior:** Deleting a `Database Connection` drains and closes its connection pools, purges cached `Schema Metadata` and retrieval indexes, transitions any non-terminal approvals (`PENDING_APPROVAL`, `APPROVED`) for that connection to `INVALIDATED`, and **permanently purges all database credentials** (encrypted passwords, wallets, private keys) and sensitive connection details (connection strings, raw hostnames/IPs/ports).
2. **Workspace Deletion Behavior:** Deleting a `Workspace` cascades deletion and credential purging across all workspace-owned deletable resources (`Database Connection` profiles/credentials, `Provider Configuration` BYOK keys, cached `Schema Metadata`, active `Query Session` data, and pending approvals) while **preserving immutable `Audit Event` records** (and `Usage Ledger` accountability records) according to platform retention policy.
3. **Referential Integrity Strategy:** Immutable `Audit Event` records must **never** use cascading deletes from `Database Connection` or `Workspace`, and must **never** be blocked by restrictive foreign-key constraints when a user deletes a connection or workspace. Instead, audit records store **decoupled immutable snapshot references** (`workspaceId`, `connectionId`, `actorUserId`, and non-sensitive event-time metadata) rather than hard `ON DELETE CASCADE` / `ON DELETE RESTRICT` dependencies on live connection/workspace rows.
4. **Retention of Non-Sensitive Historical Connection Metadata:** After connection or workspace deletion, `Audit Event` records retain only non-sensitive historical connection metadata captured at event time—such as `connectionId`, `workspaceId`, database engine/dialect (`Oracle` or `PostgreSQL`), non-sensitive connection alias/label (if policy-permitted), `connectionConfigVersion`, and operation/outcome classifications.
5. **Prohibition on Retaining Credentials or Sensitive Connection Details:** Neither post-deletion `Audit Event` snapshots nor historical records may retain database passwords, wallets, BYOK/platform API keys, decrypted secrets, network endpoints (hostnames, IPs, ports, TNS strings), or confidential query result rows.

---

## 11. Deployment Architecture

Diagram 5 shows how QueryMind AI evolves from **Phase 1 (Web MVP)** and **Phase 2 (Advanced Web)** into **Phase 3 (Windows & macOS Desktop)** while sharing one frontend codebase and core application contracts rather than building unrelated products.

```mermaid
flowchart TB
    subgraph Phase1And2["Phase 1 Web MVP & Phase 2 Advanced Web (Cloud-Hosted)"]
        Browser["Web Browser (Shared Presentation Layer)"]
        CloudAPI["Cloud Backend (Modular Monolith)"]
        CloudStore["Cloud Operational Store & Secret Vault"]
        CloudRetrieval["Phase 2 Retrieval & Benchmark Services"]
        CloudAI["External Cloud AI Providers (Cloud Inference)"]
        RemoteDB["Remote Oracle & PostgreSQL Databases"]

        Browser -->|"HTTPS"| CloudAPI
        CloudAPI --> CloudStore
        CloudAPI -.->|"Phase 2"| CloudRetrieval
        CloudAPI -->|"TLS (QueryMind API & Cloud BYOK)"| CloudAI
        CloudAPI -->|"TLS + SSRF Egress Controls"| RemoteDB
    end

    subgraph Phase3Desktop["Phase 3: Windows & macOS Desktop (Shared UI + Desktop Local Core)"]
        DesktopApp["QueryMind Desktop UI (Shared Presentation Shell)"]
        DesktopCore["QueryMind Desktop Local Core (Local API, Governance, Validation & Adapters)"]
        NativeCreds["OS Native Credential Store (Keychain / Credential Manager)"]
        NativeDB["Native Local DB Connector (Oracle & PostgreSQL)"]
        LocalDB["Local Oracle / PostgreSQL"]
        LocalRuntime["Local AI Inference Runtime (Offline Capable)"]

        DesktopApp -->|"Local IPC / Shared API Contracts"| DesktopCore
        DesktopCore --> NativeCreds
        DesktopCore --> NativeDB
        NativeDB --> LocalDB
        DesktopCore --> LocalRuntime
        DesktopCore -.->|"HTTPS (QueryMind API & Trial Credits, Explicit User Consent)"| CloudAPI
        DesktopCore -.->|"Optional Direct BYOK Cloud AI (TLS, Explicit User Consent)"| CloudAI
        DesktopCore -.->|"Optional Remote DB (TLS)"| RemoteDB
    end
```

### 11.1 Lifecycle Stage Breakdown

- **Phase 1: Web MVP**
  - Cloud-hosted Web Frontend + Cloud Backend (proposed Modular Monolith).
  - Supports **QueryMind API** (server-managed keys + atomic trial credits) and **BYOK**.
  - Supports **remote/network-accessible** Oracle and PostgreSQL databases only (with SSRF egress protections).
  - Full recursive AST validation, deterministic policy enforcement, explicit approval, tabular results, query history, and audit logging.
- **Phase 2: Advanced Web Platform**
  - Adds Schema-Aware RAG / evaluated retrieval enhancements, Online Model Catalogue & Model Benchmarking, Execution-Guided SQL Correction, Interactive Charts & Analytics (Component 18), and expanded usage/audit dashboards (`SRS` §2.2).
- **Phase 3: Windows and macOS Desktop**
  - Packages the **shared Presentation Layer** (`Desktop UI`) and **Desktop Local Core** (local Application API, SQL governance, validation, approval, and database/AI adapters) into a cross-platform desktop application (`Desktop framework UNDER EVALUATION`).
  - Introduces native OS credential storage (Windows Credential Manager / macOS Keychain) for local DB and Desktop BYOK credentials (**defaulting to local-only storage with no automatic cloud synchronization**), **native local database connectivity** (localhost/socket/local Oracle & PostgreSQL instances), and **Local AI inference** capable of running without external cloud AI transmission (`SRS` §2.3, NFR-02).
  - **Desktop `QueryMind API` Routing Rule:** Desktop requests using `QueryMind API` mode **must route through the QueryMind Cloud API (`CloudAPI`)** so platform-owned provider credentials and trial credit enforcement remain strictly inside the cloud backend. Platform keys are never packaged into desktop binaries.
  - **Desktop BYOK, Local-to-Cloud Consent & Remote DB:** Direct BYOK inference uses user-owned credentials stored locally in the OS secure credential store by default according to explicit user configuration and privacy settings; any transition from Local AI to Cloud AI requires explicit user authorization (§12.1). Remote DB connectivity continues to be supported alongside local DBs (`desktop routing/sync mechanics UNDER EVALUATION`).

#### 11.1.1 Phase 3 Offline Desktop Behavior & Identity Boundaries

When Phase 3 Desktop operates offline (disconnected from `CloudAPI`), capabilities remain strictly separated from cloud-dependent guarantees:

- **Locally Verifiable Identity vs. Cloud Authentication/Authorization:** Offline mode relies strictly on **locally verifiable OS/device identity** (e.g., OS user session paired with a locally encrypted workspace profile unlocked via OS credential storage). **Cloud sessions, cloud RBAC checks, `QueryMind API` trial credit accounting, and server-side authorization are NOT available when offline**—requests requiring cloud authentication or cloud-managed resources fail closed until connectivity returns and cloud session re-authentication succeeds.
- **Local Model Discovery & Model Catalogue Availability:** Offline inference uses **live local runtime model discovery** (probing locally installed runtimes and hardware compatibility) combined with a **locally cached read-only snapshot of the Model Catalogue** (for metadata/benchmark context of synced entries). Online catalogue refresh and online benchmarking are unavailable offline.
- **Local Encrypted Persistence for Query History & Audit:** Query sessions, generated SQL, approvals, execution metadata, and append-only security audit events created offline are stored in **local encrypted persistence** (protected by OS-backed key material, `storage engine UNDER EVALUATION`), maintaining full local governance traceability without transmitting data externally.
- **Optional Synchronization on Reconnect:** When network connectivity returns and the user re-authenticates with `CloudAPI`, eligible workspace metadata/history/catalogue caches may sync **only under explicit user opt-in and conflict/merge policy** (`sync protocol UNDER EVALUATION`). **Desktop BYOK credentials and local-only database credentials are never automatically synchronized to the cloud.**

### 11.2 Cloud-Hosted vs. Local Execution Matrix

| Capability                                        | Phase 1–2 Web                             | Phase 3 Desktop (Online)                                                                         | Phase 3 Desktop (Offline)                                                                     |
| :------------------------------------------------ | :---------------------------------------- | :----------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| **Presentation UI**                               | Cloud-served in Browser                   | Local Desktop UI Shell (shared codebase)                                                         | Local Desktop UI Shell                                                                        |
| **Identity & Authorization**                      | Cloud AuthN & Server AuthZ                | Cloud AuthN/AuthZ (for cloud workspaces) + Local Core checks                                     | **Local verifiable OS/device identity only** (cloud sessions & server-side AuthZ unavailable) |
| **SQL AST Parsing, Policy & Approval Gate**       | Cloud Backend                             | Desktop Local Core (or Cloud Backend when using hosted workspace)                                | Desktop Local Core (full local AST + policy + approval)                                       |
| **QueryMind API (Platform Keys & Trial Credits)** | Cloud Backend                             | **Routed via Cloud Backend (`CloudAPI`)** — platform keys & trial ledger stay cloud-only         | **Unavailable** (requires online cloud backend & trial ledger)                                |
| **BYOK Cloud Inference & Key Storage**            | Cloud Backend (Cloud KMS/AEAD) → Cloud AI | Local OS Credential Store by default (no auto cloud sync); Desktop Local Core / Cloud → Cloud AI | **Unavailable** (requires external network)                                                   |
| **Local AI Inference & Model Discovery**          | Not Supported                             | Local Desktop Runtime via Desktop Local Core (zero external transmission)                        | **Supported** (local runtime discovery + cached local catalogue snapshot)                     |
| **Remote Oracle / PostgreSQL**                    | Cloud Backend → Remote DB (SSRF-guarded)  | Desktop Local Core or Cloud Backend → Remote DB                                                  | **Unavailable** (requires network; unless LAN-only local-network DB is explicitly configured) |
| **Localhost / Native Oracle & PostgreSQL**        | Not Supported (`SRS` §2.5)                | Desktop Local Core → Native Local DB Connector → Local DB                                        | **Supported** (Desktop Local Core → Native Local DB Connector → Local DB)                     |
| **Query History & Audit Persistence**             | Cloud Operational Store                   | Local Encrypted Store / Optional Cloud Sync (user-authorized)                                    | **Local Encrypted Persistence** (optional user-authorized sync on reconnect + cloud re-auth)  |

---

## 12. Failure Handling and Reliability

QueryMind AI treats failures deterministically, surfaces clear non-sensitive errors to users, and logs redacted diagnostics. **Concrete retry counts, backoff timings, and circuit-breaker thresholds are configurable policy parameters—no unapproved retry policies are invented here.**

| Failure Scenario                                      | Detection Layer                     | Expected System Behavior                                                                                                                                                                                                                                                             | Retry / Recovery Stance                                                                                                                         |
| :---------------------------------------------------- | :---------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. AI Provider Unavailable**                        | Provider Adapter / AI Gateway       | Normalize to `PROVIDER_ERROR`; preserve user prompt and schema context; log redacted provider failure.                                                                                                                                                                               | Inform user cleanly; allow user to retry, switch model, or switch AI mode. No silent billing fallback.                                          |
| **2. Database Unavailable**                           | Oracle / PostgreSQL Adapter         | Mark connection status `DEGRADED`/`UNAVAILABLE`; close/evict broken pool handles; return safe connectivity error.                                                                                                                                                                    | Do not queue unapproved writes blindly; user may re-test connection.                                                                            |
| **3. Connection Timeout**                             | DB Adapter / AI Gateway             | Trigger server-side query cancellation (DB) or abort AI request at configured timeout; rollback active DB transaction if open; evict physical DB connection if cancellation or rollback fails.                                                                                       | Surface explicit timeout error (`DB_TIMEOUT` or `AI_TIMEOUT`); no silent retry on SQL execution.                                                |
| **4. Invalid AI Output**                              | SQL Generation Engine / AST Parser  | Reject non-conforming AI JSON or non-SQL text; log generation failure metric.                                                                                                                                                                                                        | Allow user-triggered regeneration or prompt clarification; never pass raw unparsed text toward execution.                                       |
| **5. SQL Validation Rejection**                       | AST Parser / Policy Engine          | Block DDL, multi-statements, invalid objects, or prohibited operations; return specific policy/syntax explanation.                                                                                                                                                                   | Approval disabled until user edits SQL or regenerates a compliant query.                                                                        |
| **6. Approval Expiration**                            | SQL Approval Management             | Reject execution request with `APPROVAL_EXPIRED`; audit attempt.                                                                                                                                                                                                                     | User must review current preview and grant fresh explicit approval.                                                                             |
| **7. Execution Failure**                              | SQL Execution Engine / DB Adapter   | Catch DB runtime error (`ORA-*` / `SQLSTATE`), handle engine-specific transaction state (Oracle statement-level vs PG `25P02` aborted transaction), sanitize/classify error per §5.4.1, record `Execution Record` outcome `FAILED`, and preserve terminal `CONSUMED` approval state. | Offer Phase 1 user-triggered regeneration or Phase 2 execution-guided correction using sanitized error summaries only; requires fresh approval. |
| **8. Transaction Rollback**                           | SQL Execution Engine                | Roll back open transaction on eligible write failure, timeout, or pre-commit affected-row threshold breach; reset pool session state or evict physical connection if rollback/reset fails.                                                                                           | Report `ROLLED_BACK` status explicitly; **never automatically re-execute writes**.                                                              |
| **9. Trial Credit Exhaustion**                        | Trial Credit & Usage Mgmt           | Atomically fail pre-inference reservation (`QUOTA_EXHAUSTED`) under concurrency control; notify user of zero available balance (accounting for any pending holds).                                                                                                                   | Offer immediate switch to BYOK (or Local AI in Phase 3); **never charge platform keys silently**.                                               |
| **10. Network Interruptions**                         | Application API / Usage & Execution | Use `idempotencyKey` + `reservationId` on credit holds/settlements/refunds and idempotency keys on execution submissions.                                                                                                                                                            | Prevents duplicate trial credit deduction, orphaned un-reconciled holds, and duplicate SQL execution on client/network retries.                 |
| **11. Partial Result Failures**                       | Query Result Processing             | If streaming/fetching fails mid-result or exceeds row/byte limits, close cursor cleanly and mark result as partial/truncated with reason.                                                                                                                                            | Return clear partial-result warning rather than silently presenting incomplete data as complete.                                                |
| **12. Lost Commit Acknowledgement (`INDETERMINATE`)** | SQL Execution Engine / DB Adapter   | When connection/timeout failure occurs after `COMMIT` transmission before acknowledgement arrives, record `INDETERMINATE` and **evict physical connection** immediately.                                                                                                             | **Never automatically retry indeterminate writes.** Surface explicit warning instructing user to verify database state before re-running.       |

### 12.1 Phase 3 Desktop Local AI Failure Handling

> [!IMPORTANT]
> **Local-First Privacy Guarantee (`SRS` NFR-02):** When `Local AI` is selected, local schema metadata, user prompts, and database diagnostics must **never** be silently transmitted to external cloud AI providers upon local failure. Any switch from `Local AI` to `QueryMind API` or `BYOK` requires **explicit user authorization** and compliance with configured privacy settings.

| Local AI Failure Scenario                          | Detection Layer                            | System Behavior (Desktop Local Core & Local Adapter)                                                                                                                                                         | User-Visible Failure Handling & Recovery Options                                                                                                                                       |
| :------------------------------------------------- | :----------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Local Inference Runtime Unavailable**         | Desktop Local Core / Local Runtime Adapter | Classify as `LOCAL_RUNTIME_UNAVAILABLE` when the local runtime daemon/service is not installed, not running, or unreachable on local IPC/loopback; audit redacted event.                                     | Display clear runtime status error with guided steps to start/install or reconfigure the local runtime, or an explicit opt-in prompt to switch to Cloud AI if privacy settings permit. |
| **2. Model Missing**                               | Local Runtime Adapter / Model Catalogue    | Classify as `LOCAL_MODEL_MISSING` if the selected local model artifact is absent, deleted, or fails integrity verification prior to inference.                                                               | Inform user which local model is missing; offer selection of another verified local model or manual download/import—never auto-switch to cloud.                                        |
| **3. Incompatible Model**                          | Local Runtime Adapter / AI Gateway         | Classify as `LOCAL_MODEL_INCOMPATIBLE` when architecture, quantization format, context window, or structured-output capability is unsupported by the active runtime or prompt requirements.                  | Explain incompatibility (e.g., unsupported quantization or context capacity too small for schema slice); prompt user to choose a compatible local model or reduce schema scope.        |
| **4. Insufficient Memory (Pre-Flight)**            | Desktop Local Core Hardware Check          | Before loading/invoking the model, compare estimated model + context memory footprint against available system RAM/VRAM; abort pre-flight with `LOCAL_INSUFFICIENT_MEMORY`.                                  | Warn user clearly about insufficient available RAM/VRAM; suggest closing memory-heavy apps, selecting a smaller quantized local model, or explicitly authorizing Cloud AI if allowed.  |
| **5. Out-of-Memory (OOM) Failure (Mid-Inference)** | Local Runtime Adapter                      | Detect runtime OOM termination/allocation failure during inference; release/reset local runtime handles cleanly, classify as `LOCAL_OOM_FAILURE`, and preserve user prompt without corrupting session state. | Surface understandable OOM notice; advise switching to a smaller local model or shorter context, or explicitly authorizing a Cloud AI mode (subject to privacy settings).              |
| **6. Local Inference Timeout**                     | AI Gateway / Local Runtime Adapter         | Cancel local generation request cleanly at configurable local inference timeout, release local compute buffers, and classify as `LOCAL_INFERENCE_TIMEOUT`.                                                   | Inform user that local generation timed out; allow retry, switching to a faster/smaller local model, or explicit user-authorized switch to Cloud AI.                                   |

---

## 13. Architecture Trade-offs and Open Decisions

Per `AGENTS.md` §4 and `SRS` §8, §12, all unbenchmarked architecture and technology choices are labelled `PROPOSED` or `UNDER EVALUATION`.

| Decision Area                          | Current Proposal                                                                                                                                                                  | Alternatives                                                                                                         | Evaluation Criteria                                                                                                                                                                                                                                                                                                                             | Current Status     |
| :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------- |
| **Modular Monolith vs. Microservices** | Modular Monolith (`PROPOSED`)                                                                                                                                                     | Distributed Microservices; Serverless Functions                                                                      | Security boundary simplicity, latency, operational overhead, team velocity, future extractability                                                                                                                                                                                                                                               | `PROPOSED`         |
| **Backend Framework**                  | None locked                                                                                                                                                                       | Python (e.g., FastAPI), TypeScript (e.g., NestJS/Fastify), Go, Java/Spring                                           | Oracle & PostgreSQL driver maturity, SQL AST parser ecosystem, AI SDK support, performance                                                                                                                                                                                                                                                      | `UNDER EVALUATION` |
| **Frontend Framework**                 | Web SPA / SSR framework supporting desktop packaging                                                                                                                              | React/Next.js, Vue/Nuxt, SvelteKit                                                                                   | Desktop shell compatibility (Phase 3), rich data grid/chart ecosystem, maintainability                                                                                                                                                                                                                                                          | `UNDER EVALUATION` |
| **SQL Parser (AST)**                   | Dialect-aware parser supporting Oracle & PostgreSQL                                                                                                                               | `sqlglot`, `libpg_query` + Oracle parser, ANTLR4 grammars, vendor-specific parsers                                   | Oracle & PostgreSQL grammar fidelity, multi-statement detection, recursive AST traversal, **PG dollar-quoting, Oracle `q'[...]'` quoting, PG JSONB existence operators (`?` / any-key / all-key) vs bind-placeholder collisions, Oracle `(+)` outer joins, PG `search_path`, Oracle `CURRENT_SCHEMA`/synonyms, ambiguous identifier rejection** | `UNDER EVALUATION` |
| **AI Provider and Models**             | Multi-provider via AI Gateway                                                                                                                                                     | Managed frontier APIs, open-weight hosted APIs, Phase 3 local models                                                 | SQL execution accuracy (`>=85%` target), schema linking (`>=90%` target), latency, cost, structured output                                                                                                                                                                                                                                      | `UNDER EVALUATION` |
| **Schema Retrieval Strategy**          | Pluggable retrieval interface (hybrid candidate)                                                                                                                                  | Full-schema injection, lexical + FK graph, dense vector + FK graph, hybrid + rerank                                  | Schema linking accuracy, context token reduction, latency, robustness on large schemas                                                                                                                                                                                                                                                          | `UNDER EVALUATION` |
| **Embedding Model**                    | None locked                                                                                                                                                                       | Cloud embedding APIs vs local/open-weight embedding models                                                           | Retrieval recall on technical schema names, multilingual/abbreviation handling, desktop portability                                                                                                                                                                                                                                             | `UNDER EVALUATION` |
| **Vector Storage**                     | None locked                                                                                                                                                                       | Embedded/in-process index, `pgvector` in operational PG store, dedicated vector DB                                   | Operational simplicity, tenant isolation, query latency, desktop offline compatibility                                                                                                                                                                                                                                                          | `UNDER EVALUATION` |
| **Database Access Layer**              | Explicit thin driver adapters (Oracle & PostgreSQL)                                                                                                                               | ORM-heavy abstraction vs raw parameterized driver wrappers (`python-oracledb`/`psycopg`, `node-oracledb`/`pg`, etc.) | Pooling control, TLS/wallet support, metadata introspection, explicit transaction/timeout control, **Oracle listener/SCAN redirect handling under SSRF egress rules**                                                                                                                                                                           | `UNDER EVALUATION` |
| **Desktop Framework (Phase 3)**        | Shared-web-UI cross-platform wrapper                                                                                                                                              | Tauri, Electron, native platform shells                                                                              | Bundle size, OS keychain & local DB connector integration, local AI runtime bridging, Windows/macOS parity                                                                                                                                                                                                                                      | `UNDER EVALUATION` |
| **Deployment Infrastructure**          | Containerized cloud deployment                                                                                                                                                    | Managed PaaS, Kubernetes, VM-based deployment                                                                        | Network egress control to remote DBs, secret management integration, scaling, operational cost                                                                                                                                                                                                                                                  | `UNDER EVALUATION` |
| **Local Inference Runtime (Phase 3)**  | Pluggable local runtime adapter                                                                                                                                                   | Ollama, `llama.cpp`, ONNX Runtime, vLLM (local)                                                                      | Windows/macOS hardware compatibility, model discovery APIs, quantization performance                                                                                                                                                                                                                                                            | `UNDER EVALUATION` |
| **Credential Storage & KMS**           | Cloud AEAD envelope encryption + KMS (`UNDER EVALUATION`) + Desktop OS Keychain (no auto sync)                                                                                    | Cloud KMS (AWS/GCP/Azure), HashiCorp Vault, HSM-backed envelope encryption, OS Keychain/Credential Manager           | AEAD construction & AAD binding, key rotation/revocation, cache eviction, zero plaintext exposure, desktop offline support                                                                                                                                                                                                                      | `UNDER EVALUATION` |
| **Trial Credit Accounting Policy**     | Server-side immutable ledger with atomic reservations, idempotent issuance/settlement, one-time eligibility checks, duplicate/concurrent grant protection, and admin abuse review | Request-count quotas vs token-weighted credit units; strict account/workspace verification vs lightweight onboarding | Fairness across models, abuse resistance, duplicate/race-free grant enforcement, grant/reversal auditability, admin configurability                                                                                                                                                                                                             | `UNDER EVALUATION` |

---

## 14. Architecture Quality Attributes

All quantitative metrics referenced from `SRS` §10 are **proposed evaluation targets, not achieved results**. No benchmark outcomes are claimed in this design document.

1. **Security:** Enforced through defense-in-depth—workspace/tenant isolation, encrypted credential boundaries, untrusted-AI isolation, AST-based SQL parsing, deterministic policy checks (blocking DDL/admin and unsafe writes), cryptographic human approval binding, immediate pre-execution revalidation, least-privilege DB accounts, and append-only audit trails (`SRS` §10 target: `100%` prohibited-operation tests blocked).
2. **Accuracy:** Supported by canonical schema normalization, FK-aware schema retrieval, dialect-isolated prompts (Oracle vs PostgreSQL), ambiguity clarification loops, and Phase 2 execution-guided correction (`SRS` §10 proposed targets: `>= 85%` SQL execution accuracy, `>= 90%` schema linking accuracy, `>= 80%` correction success).
3. **Privacy:** Minimized schema-only context sent to external AI providers, zero DB credential transmission to AI, server-only platform keys, user-isolated encrypted BYOK keys, non-persistence of full confidential result rows, and external-network-free Local AI in Phase 3 Desktop.
4. **Performance:** Addressed via connection pooling isolated per connection, cached/indexed schema metadata to avoid repeated full catalog scans, configurable query timeouts, bounded fetch/row caps, and paginated tabular result delivery.
5. **Reliability:** Delivered through strict transaction/rollback boundaries, idempotency keys on credit deduction and query execution, single-use approval tokens, categorized failure mapping, and non-silent quota enforcement.
6. **Maintainability:** Modular monolith boundaries keep presentation, API DTOs, AI orchestration, SQL governance, and database adapters decoupled, testable, and free of cross-engine spaghetti logic.
7. **Scalability:** Stateless Application API and AI/Governance orchestration layers allow horizontal scaling of backend instances once state (approvals, ledgers, metadata caches, pools) is cleanly scoped; heavy Phase 2 retrieval/benchmarking workloads can be isolated without redesigning core contracts.
8. **Portability:** Shared frontend and API contracts allow Phase 1–2 Web capabilities to extend cleanly into Phase 3 Windows and macOS Desktop applications via platform-specific native adapters.
9. **Observability:** Correlation IDs trace every request across schema retrieval, AI Gateway, AST validation, approval, and DB execution into structured, secret-redacted logs and metrics (Component 21).
10. **Extensibility:** Provider Adapter Layer (Component 8), pluggable Retrieval sub-module (Component 6), and Database Adapter interface (Components 15–16) allow adding new AI providers, local runtimes, retrieval backends, or database engines in future phases without rewriting SQL governance.
