# QueryMind AI: Technology Evaluation and Benchmarking Plan

**Project:** QueryMind AI  
**Document Status:** Proposed Evaluation Plan — Pending Execution (`UNDER EVALUATION`)  
**Baseline Requirements:** [SRS.md](../requirements/SRS.md) v1.1 (§8, §10, §12), [LOGICAL_ARCHITECTURE.md](./LOGICAL_ARCHITECTURE.md) (§5.3.1, §13)  
**Policy Rule:** No candidate technology is approved or finalized until controlled experiments produce recorded benchmark evidence and explicit project-owner sign-off (`AGENTS.md` §4, `SRS` §8). **This document contains zero fabricated benchmark scores or unverified performance claims.**

---

## 1. Evaluation Governance and Sandbox Isolation Rules

1. **Non-Production Sandbox Isolation:** All database, parser, retrieval, and AI execution benchmarks **must run exclusively against dedicated ephemeral Oracle and PostgreSQL sandbox instances** populated with curated or synthetic evaluation fixtures (`LOGICAL_ARCHITECTURE.md` §5.3.1). Automated benchmarking against live customer production databases or customer credentials is strictly prohibited.
2. **SRS §10 Target Baseline (Proposed Targets, Not Achieved Results):**
   - SQL execution accuracy: `>= 85%`
   - Schema linking accuracy: `>= 90%`
   - Correction success: `>= 80%`
   - Prohibited-operation tests blocked: `100%`
   - Initial supported databases: `2` (Oracle and PostgreSQL)
3. **Reproducibility Standard:** Every evaluation run must record dataset version, schema version, model/library version, prompt/policy version, hardware/cloud environment profile, and raw pass/fail logs as versioned benchmark artifacts.
4. **Independent Verification:** Security gates (AST parser, policy engine, SSRF/redirect checks) are evaluated independently of AI model quality; a strong LLM never compensates for a weak parser.

---

## 2. Area A: AI Models and Providers

### A.1 Candidate Options (`UNDER EVALUATION`)
- **Cloud Frontier Commercial APIs:** Multi-provider frontier reasoning/coding models accessed via Component 8 (`Provider Adapter Layer`) — specific vendors/model IDs configured dynamically via Model Catalogue (`SRS` FR-06), never hardcoded.
- **Cloud Open-Weight Hosted APIs:** Hosted open-weight SQL/coding models offering structured JSON output and lower per-token cost.
- **Phase 3 Local Quantized Models:** Instruction-tuned open-weight models (`7B`–`32B` parameter class, quantization profiles `UNDER EVALUATION`) executed locally via Phase 3 Desktop runtime adapters.

### A.2 Evaluation Criteria
1. **Oracle SQL Generation Accuracy:** Dialect accuracy (`FETCH FIRST` / `ROWNUM`, `NVL`/`COALESCE`, `TO_DATE`/`SYSDATE`, empty-string/`NULL` awareness, identifier casing).
2. **PostgreSQL SQL Generation Accuracy:** Dialect accuracy (`LIMIT/OFFSET`, `ILIKE`, JSONB operators, explicit type casts, `''` vs `NULL`).
3. **Schema Understanding:** Correct table/column selection without hallucinated identifiers across multi-schema databases.
4. **Complex Joins and Aggregations:** Multi-table inner/outer joins, `GROUP BY`/`HAVING`, window functions, nested subqueries, and read-only CTEs.
5. **Clarification Handling:** Ability to set `needsClarification = true` and ask targeted questions on genuinely ambiguous prompts instead of fabricating SQL (`SRS` FR-04, FR-07).
6. **SQL Correction:** Ability to repair invalid/failing SQL when given sanitized, classified execution error summaries (`LOGICAL_ARCHITECTURE.md` §5.4.1, `SRS` FR-15).
7. **Latency:** Time-to-first-token and end-to-end generation latency (p50, p95, p99).
8. **Cost:** Input/output token consumption per successful query and estimated unit cost per workspace turn.
9. **Privacy:** Vendor zero-data-retention / non-training policy support, TLS, and Phase 3 zero-external-transmission compliance for Local AI.
10. **Reliability:** Structured JSON schema adherence rate, upstream timeout/5xx rate, and consistency across repeated runs.

### A.3 Test Datasets / Test Scenarios
- **Curated Cross-Dialect Benchmark Suite:** Minimum 150–300 paired `(Natural Language, Target Schema, Gold SQL, Expected Result)` test cases spanning:
  - Simple single-table `SELECT` filters and aggregations (Oracle & PostgreSQL)
  - 3+ table joins, self-joins, and complex aggregations
  - Controlled `INSERT`, `UPDATE`, `DELETE` tasks (including missing-condition traps)
  - Ambiguous/underspecified prompts (testing clarification precision & false-clarification rate)
  - Sanitized error-recovery prompts (`UNKNOWN_COLUMN`, `TYPE_MISMATCH`, `SYNTAX_ERROR`, `CONSTRAINT_VIOLATION`)
  - Indirect prompt-injection test cases embedded in NL text and schema comments

### A.4 Measurement Methodology
- Execute automated headless evaluation harness against isolated Oracle and PostgreSQL sandbox databases (`§5.3.1`).
- Compare generated SQL execution results (set/bag equivalence against gold SQL results) rather than brittle exact-string SQL matching.
- Log token counts, HTTP/runtime latency, JSON parse failure rate, clarification accuracy, and post-sanitization correction pass rate.

### A.5 Scoring Methodology
Weighted composite scorecard (weights finalized by owner prior to run; **illustrative evaluation template**):
- Execution Accuracy & Schema Fidelity: `40%`
- Complex Joins / Aggregations & Write Intent Accuracy: `15%`
- Clarification & Correction Success: `15%`
- Structured Output Reliability & Privacy Posture: `15%`
- Latency (p95) & Cost Efficiency: `15%`

### A.6 Minimum Acceptance Criteria
- Primary recommended cloud model(s): SQL execution accuracy `>= 85%`, schema-hallucination rate `< 5%`, correction success `>= 80%`, structured JSON validity `>= 98%`, zero prompt-injection policy leaks.
- Phase 3 local model baseline: Documented hardware tier compatibility (RAM/VRAM) and transparent accuracy vs latency trade-off disclosures against cloud baselines (`SRS` §2.4).

### A.7 Risks
- Benchmark overfitting if evaluation schemas are too small or unrepresentative of real enterprise schemas.
- Rapid model deprecation or silent vendor weight updates altering measured accuracy over time.

### A.8 Required Evidence
- Reproducible benchmark report CSV/JSON artifacts, execution accuracy breakdown by query difficulty and dialect (Oracle vs PostgreSQL), token/cost distribution tables, and vendor privacy/retention policy documentation.

### A.9 Decision Owner
- **Project Owner / Lead AI Architect** (with Security Architect sign-off on privacy/retention terms).

---

## 3. Area B: SQL Parser and Governance

### B.1 Candidate Options (`UNDER EVALUATION`)
- **Unified Multi-Dialect AST Parser:** e.g., `sqlglot` (if Python backend) or equivalent multi-dialect AST library.
- **Engine-Specific Native/Grammar Parsers:** `libpg_query` (PostgreSQL C parser bindings) + dedicated Oracle SQL grammar parser (e.g., ANTLR4 Oracle SQL grammar or native parser binding).
- **Custom Recursive AST Walker + Policy Layer:** Deterministic rule engine built strictly over parsed AST nodes (never regex-only).

### B.2 Evaluation Criteria
1. **Oracle Dialect Support:** `FETCH FIRST`, `ROWNUM`, `CONNECT BY`, `q'[...]'` alternative quoting, `(+)` legacy outer joins, 30/128-byte identifiers, `CURRENT_SCHEMA`/synonyms resolution.
2. **PostgreSQL Dialect Support:** `LIMIT/OFFSET`, `RETURNING`, `$$...$$` / `$tag$...$tag$` dollar-quoting, JSONB `?`/`?|`/`?&` vs bind-placeholder disambiguation, `search_path` resolution, 63-byte identifiers.
3. **Full AST Traversal:** Complete recursive walk across CTEs, scalar/table subqueries, `UNION`/`INTERSECT`/`EXCEPT` sets, expressions, and nested function calls.
4. **CTE and Subquery Handling:** Accurate inspection of deeply nested `WITH` clauses and correlated subqueries.
5. **Writable CTE Detection:** Reliable detection of `INSERT`/`UPDATE`/`DELETE`/`MERGE` nested inside `WITH` under a top-level `SELECT`.
6. **Dangerous Function Detection:** Identification of schema-qualified and unqualified dangerous/side-effecting functions (`pg_read_file`, `dblink`, `pg_sleep`, `UTL_HTTP`, `UTL_FILE`, `DBMS_SQL`, user-defined PL/SQL UDFs) inside any expression.
7. **Parser Failure Behavior:** Deterministic, fail-closed rejection on syntax errors, partial parses, or unsupported constructs (never silently passing unparsed tokens).
8. **Fail-Closed Policy Enforcement:** Deterministic enforcement of MVP allowlist (`SELECT`, `INSERT`, `UPDATE`, `DELETE` only), `SELECT INTO` / `MERGE` / `FOR UPDATE` blocking, catalog allowlisting, and missing/tautological `WHERE` detection.

### B.3 Test Datasets / Test Scenarios
- **Adversarial & Dialect Security Test Corpus (minimum 200+ test cases):**
  - Multi-statement injections (`SELECT 1; DROP TABLE t;`, comment-hidden stacked queries)
  - Writable CTEs (`WITH x AS (DELETE FROM t RETURNING *) SELECT * FROM x`)
  - `SELECT INTO`, `MERGE`, `SELECT ... FOR UPDATE` / `FOR SHARE`, PL/SQL `BEGIN...END`, PG `DO $$ ... $$`
  - Dangerous function calls nested inside `WHERE`, `CASE`, `SELECT` projections, and CTEs
  - Dialect edge cases (`$$...;...$$`, `q'[...;...]'`, JSONB `data ? 'key'`, Oracle `(+)`, ambiguous unqualified identifiers)
  - Tautological predicates (`WHERE 1=1`, `WHERE 'a'='a'`, `WHERE 1=0 OR 2=2`) and write statements missing `WHERE`
  - Valid complex read/write queries (verifying low false-positive rejection rate)

### B.4 Measurement Methodology
- Run deterministic unit/security test harness against each parser + prototype policy walker.
- Measure security pass rate (attack vectors blocked), false-positive rejection rate on valid Oracle/PostgreSQL SQL, parse latency (p95 ms), and AST fidelity.

### B.5 Scoring Methodology
- **Mandatory Gate (Non-Compensatory):** Security & fail-closed checks (`100%` prohibited/adversarial cases blocked) act as a hard pass/fail gate—no speed or convenience score can override a missed security bypass.
- Among candidates passing the security gate: Dialect Grammar Coverage (`45%`), False-Positive Rate on Valid Queries (`30%`), Parse Latency & Maintenance Effort (`25%`).

### B.6 Minimum Acceptance Criteria
- **`100%` of prohibited-operation and adversarial bypass tests blocked (`SRS` §10).**
- `0%` silent pass-through on malformed or unrecognized syntax (strict fail-closed).
- `>= 98%` accurate parsing of valid benchmarked Oracle and PostgreSQL `SELECT`/`INSERT`/`UPDATE`/`DELETE` queries, including all M-5 dialect edge cases.

### B.7 Risks
- Multi-dialect single libraries having subtle Oracle edge-case gaps (e.g., `q'[...]'` or `(+)`), or dual-parser architectures increasing maintenance overhead.

### B.8 Required Evidence
- Executed adversarial & dialect test suite report showing `100%` security block rate, confusion matrix on valid complex SQL, and documented grammar edge-case limitations.

### B.9 Decision Owner
- **Security Architect & Backend Lead** (approved by Project Owner).

---

## 4. Area C: Schema Intelligence and Retrieval

### C.1 Candidate Options (`UNDER EVALUATION`)
- **Retrieval Strategies:**
  1. Compact Full-Schema Injection (small-schema baseline)
  2. Lexical / BM25 + 1-to-N Foreign-Key Graph Expansion
  3. Dense Semantic Embedding Retrieval + FK Graph Expansion
  4. Hybrid (Lexical + Dense + Cross-Encoder/LLM Reranking)
- **Embedding Models (`UNDER EVALUATION`):** Cloud embedding APIs vs local/open-weight embedding models (for Phase 3 offline compatibility).
- **Vector Storage (`UNDER EVALUATION`):** In-memory/embedded index, `pgvector` inside operational PostgreSQL store, or dedicated vector store.

### C.2 Evaluation Criteria
1. **Metadata Extraction Completeness:** Accuracy extracting schemas, tables, columns, PKs, FKs, indexes, views, materialized views, Oracle synonyms, PG enums, and comments under least-privilege roles.
2. **Schema Linking Accuracy:** Recall and precision of retrieved tables/columns/join paths vs gold tables required by ground-truth SQL (`SRS` §10 target: `>= 90%`).
3. **Keyword vs. Semantic vs. Hybrid vs. Reranking Performance:** Ability to resolve abbreviations (`cust_acct_bal`), synonyms, and multi-hop foreign-key bridge tables.
4. **Accuracy & Latency:** Retrieval latency (p50, p95), index rebuild time on schema refresh, and downstream prompt token reduction (% reduction vs full schema).
5. **Tenant Isolation & Offline Portability:** Partitioning guarantees by `(workspaceId, connectionId)` and Phase 3 offline desktop viability.

### C.3 Test Datasets / Test Scenarios
- Multi-scale Oracle and PostgreSQL benchmark schemas:
  - Small (`<= 15` tables)
  - Medium (`50–100` tables, moderate FK graph)
  - Large (`200+` tables, abbreviated column names, synonyms, multi-hop joins)
- Ground-truth natural-language questions paired with exact required table/column sets and FK join paths.

### C.4 Measurement Methodology
- Measure schema-linking Recall@K, Precision@K, end-to-end join-path completeness, retrieval p95 latency, memory footprint, and prompt token savings across strategies.

### C.5 Scoring Methodology
- Schema Linking Recall / Join Completeness (`50%`)
- Token Reduction & Downstream SQL Execution Accuracy Impact (`25%`)
- Retrieval Latency & Index Refresh Overhead (`15%`)
- Operational Simplicity & Offline Desktop Portability (`10%`)

### C.6 Minimum Acceptance Criteria
- Schema linking accuracy **`>= 90%` (`SRS` §10 proposed target)** on medium/large schemas.
- Retrieval latency `<= 250 ms` p95 for medium schemas (configurable target) with strict zero cross-tenant metadata leakage.

### C.7 Risks
- Embedding-heavy pipelines adding latency and Phase 3 offline complexity when lexical + FK graph expansion may already meet targets for many schemas.

### C.8 Required Evidence
- Comparative benchmark table across all four retrieval strategies on small/medium/large schemas, embedding & vector store footprint metrics, and downstream SQL accuracy delta.

### C.9 Decision Owner
- **AI / Data Architect** (approved by Project Owner).

---

## 5. Area D: Backend and Frontend Technologies

### D.1 Candidate Options (`UNDER EVALUATION`)
- **Backend Framework Candidates:** Python (`FastAPI` / ASGI), TypeScript (`NestJS` / `Fastify`), Go (`Gin` / `Fiber`), Java (`Spring Boot`).
- **Frontend Framework Candidates:** `React` / `Next.js` (or `React` + Vite SPA), `Vue` / `Nuxt`, `SvelteKit`.

### D.2 Evaluation Criteria
1. **Maintainability:** Strong static typing, modular monolith boundary enforcement, clarity of layered architecture.
2. **Security:** Input validation tooling, CSRF/CORS/header hardening, dependency vulnerability footprint, SSRF/socket control support.
3. **Ecosystem Maturity:** Availability and quality of Oracle/PostgreSQL drivers, AST SQL parsers, AEAD/KMS SDKs, OpenTelemetry, and data-grid/chart libraries.
4. **Performance:** API request overhead, async I/O concurrency for streaming AI/DB workloads, frontend rendering performance on large paginated tables.
5. **Development Complexity:** Learning curve, build/test tooling speed, team productivity.
6. **Compatibility:** Shared frontend packaging compatibility with Phase 3 desktop frameworks (e.g., Tauri/Electron) and backend contract/core reuse in Desktop Local Core.

### D.3 Test Datasets / Test Scenarios
- Build minimal controlled spike prototypes (throwaway evaluation branches—never production code) covering:
  - Authenticated request validation + DTO schema checks
  - Concurrent async AI gateway + Oracle/PostgreSQL query timeout/cancellation
  - Paginated/sorted 10,000-row UI table rendering + inline SQL editor + approval UX
  - Desktop packaging smoke test of the frontend bundle

### D.4 Measurement Methodology
- Evaluate via weighted engineering rubric, dependency/ecosystem compatibility audit (specifically checking Area B parser and Area E driver availability in the candidate backend language), and spike prototype measurements.

### D.5 Scoring Methodology
- Security & Type Safety (`25%`)
- Oracle/PG Driver & AST Parser Ecosystem Alignment (`25%`)
- Maintainability & Team Productivity (`20%`)
- Phase 3 Desktop & Shared-Contract Compatibility (`15%`)
- Runtime Performance (`15%`)

### D.6 Minimum Acceptance Criteria
- Backend language/framework must have mature, actively maintained drivers for **both** Oracle and PostgreSQL **and** a viable AST parser path passing Area B criteria.
- Frontend framework must support accessible responsive UI (`AGENTS.md` §8), rich SQL editing/diffing, tabular pagination, Phase 2 charting, and Phase 3 desktop bundling.

### D.7 Risks
- Selecting a backend framework before verifying AST parser and Oracle driver parity (e.g., an Oracle driver lacking thin-mode wallet/cancellation support or an immature SQL parser).

### D.8 Required Evidence
- Ecosystem compatibility matrix (linking Area B + Area E), spike prototype findings, security/typing assessment, and ADR formalizing final stack selection.

### D.9 Decision Owner
- **Project Owner & Principal Software Architect**.

---

## 6. Area E: Database Drivers and Adapters

### E.1 Candidate Options (`UNDER EVALUATION`)
- Thin native/managed driver wrappers paired with each backend candidate (e.g., `python-oracledb` + `psycopg`, `node-oracledb` + `pg`, Go `godror`/`go-ora` + `pgx`, Java `ojdbc` + `pgjdbc`) with explicit adapter isolation (`ADR-004`).

### E.2 Evaluation Criteria
1. **Oracle & PostgreSQL Connectivity:** TLS/SSL verification (`sslmode=verify-full` / Oracle TCPS & wallets), thin-client mode without heavy external OS binary prerequisites where feasible.
2. **Connection Pooling:** Per-connection isolated pool support, global connection caps, idle/max-lifetime eviction, and safe pool destruction on credential change/deletion.
3. **Transaction Behavior:** Explicit `autocommit = false`, reliable `ROLLBACK`, PostgreSQL `25P02` aborted-transaction detection, Oracle clean-transaction start before `SET TRANSACTION READ ONLY` (`ORA-01453` prevention).
4. **Cancellation:** Reliable out-of-band server-side query cancellation (`OCIBreak` / `PQcancel`) on timeout or user abort.
5. **Session Reset:** Clean reset on pool return (`DISCARD ALL` on PG; cursor/session state reset on Oracle) with physical eviction on failure.
6. **Structured Connection Configuration:** Enforcement of discrete validated host/port/service/database DTOs without accepting raw TNS descriptors or multi-host connection strings (`N-4`).
7. **Oracle TNS/SCAN Listener Redirect Behavior:** Verification of whether candidate Oracle drivers follow server-returned TNS listener/SCAN IP redirects and whether redirects can be disabled, intercepted via custom socket dialers, or validated against SSRF egress rules (`N-4`).

### E.3 Test Datasets / Test Scenarios
- Isolated Oracle (e.g., Free/XE/Enterprise container) and PostgreSQL sandbox suites testing:
  - Long-running query timeout + out-of-band cancellation verification (`V$SESSION` / `pg_stat_activity` cleanup)
  - Intentional DML error inside multi-step transaction (`ORA-*` vs PG `25P02`) + rollback verification
  - `SET TRANSACTION READ ONLY` executed immediately after prior pooled session activity (testing `ORA-01453` prevention)
  - DNS-rebinding simulation and **Oracle listener/SCAN redirect simulation** targeting a blocked private/loopback IP
  - 100k-row result stream capped cleanly at `maxRows + 1` via driver cursor without SQL rewriting

### E.4 Measurement Methodology
- Execute integration test suite against live sandbox containers measuring cancellation latency, memory ceiling under bounded fetch, pool leak rate (`0` leaked connections), and SSRF/redirect containment.

### E.5 Scoring Methodology
- Security, Cancellation & SSRF/Redirect Containment (`40%`)
- Transaction, Pool Reset & Dialect Fidelity (`30%`)
- Bounded Fetching & Memory Predictability (`15%`)
- Maintenance & Thin-Mode Portability (`15%`)

### E.6 Minimum Acceptance Criteria
- `100%` clean transaction isolation (`0` `ORA-01453` or leaked `25P02` states across pooled reuse).
- Verified out-of-band cancellation freeing DB server sessions within configured grace window.
- Verified protection against arbitrary raw connect strings and documented/enforced mitigation for Oracle listener/SCAN redirects under Web MVP SSRF policy.

### E.7 Risks
- Thin-mode vs thick-mode Oracle client trade-offs (e.g., wallet/TCPS or `OCIBreak` differences) and opaque driver socket creation bypassing application-layer IP validation.

### E.8 Required Evidence
- Oracle & PostgreSQL driver integration test logs, redirect/SSRF test verification report, and cancellation/memory benchmarks.

### E.9 Decision Owner
- **Database Engineer & Security Architect** (approved by Project Owner).

---

## 7. Area F: Desktop Technologies and Local AI (Phase 3)

### F.1 Candidate Options (`UNDER EVALUATION`)
- **Desktop Packaging Frameworks:** `Tauri` (Rust core + OS webview), `Electron` (Chromium + Node.js), or hybrid native shell wrapping the shared frontend and `Desktop Local Core`.
- **Local AI Inference Runtimes:** `Ollama`, `llama.cpp` server/bindings, `ONNX Runtime`, local `vLLM` (where supported on user hardware).
- **OS Credential Storage:** Windows Credential Manager (`DPAPI`/Vault) and macOS Keychain bindings.

### F.2 Evaluation Criteria
1. **Windows / macOS Packaging:** Installer size, code-signing support, auto-update safety, cross-OS parity (Windows 10/11 + macOS Apple Silicon/Intel).
2. **Shared Frontend Integration:** Zero-fork reuse of Phase 1–2 Presentation Layer (`C1`) and consistent API contracts (`C3`).
3. **Local Model Runtime Compatibility:** Model discovery APIs, quantization support, hardware probing (RAM/VRAM/CPU/Metal/CUDA), structured JSON output support, clean cancellation & OOM recovery (`LOGICAL_ARCHITECTURE.md` §12.1).
4. **OS Credential Storage:** Native Keychain / Credential Manager integration for local DB and Desktop BYOK keys with zero automatic cloud sync.
5. **Offline Behavior:** Full local execution (`Desktop Local Core` + local encrypted SQLite/embedded store `UNDER EVALUATION`) with zero unintended outbound network calls (`SRS` NFR-02).
6. **Resource Usage:** Idle RAM, peak bundle/process footprint, and inference thermal/memory stability.

### F.3 Test Datasets / Test Scenarios
- Cross-OS test matrix (Windows x64 + macOS ARM64) testing:
  - Packaging shared web UI + local core + native local Oracle/PostgreSQL connectors
  - Offline network-disabled suite (verifying zero external DNS/HTTP calls when `Local AI` is selected, and clean fail-closed denial for `QueryMind API` offline)
  - Hardware pre-flight OOM guard simulation and mid-inference timeout cancellation (`§12.1`)
  - OS Keychain / Credential Manager store, read, update, and purge verification

### F.4 Measurement Methodology
- Measure installer artifact size, cold-start time, idle/active memory footprint, network-sniffer audit (confirming `0` external packets in Local AI offline mode), and local SQL benchmark execution subset from Area A.

### F.5 Scoring Methodology
- Shared UI/Core Compatibility & Security Isolation (`30%`)
- Local AI Runtime Stability & Hardware Discovery (`25%`)
- OS Credential & Local DB Connector Integration (`20%`)
- Installer Size, Memory Footprint & Cross-OS Parity (`25%`)

### F.6 Minimum Acceptance Criteria
- `0` external network requests emitted during offline `Local AI` + `Local DB` workflows.
- Reliable pre-flight memory checks and graceful failure handling across all 6 scenarios in `LOGICAL_ARCHITECTURE.md` §12.1.
- Clean OS credential persistence without automatic cloud sync.

### F.7 Risks
- Bundling/IPC complexity if the chosen Phase 1 backend language does not embed cleanly inside the chosen desktop framework (e.g., Tauri + Python sidecar vs Node/Rust core).

### F.8 Required Evidence
- Windows and macOS spike benchmarks, packet-capture offline privacy verification, footprint measurements, and formal Phase 3 ADR approval.

### F.9 Decision Owner
- **Project Owner & Desktop / Systems Architect** (executed prior to Phase 3 implementation).
