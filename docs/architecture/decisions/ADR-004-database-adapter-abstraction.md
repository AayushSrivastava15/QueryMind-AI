# ADR-004: Isolated Oracle and PostgreSQL Database Adapter Abstraction

## 1. ADR Number and Title
**ADR-004:** Isolated Oracle and PostgreSQL Database Adapter Abstraction

## 2. Status
**PROPOSED** *(Adapter boundary pattern proposed; specific Oracle and PostgreSQL database drivers and pooling implementations remain `UNDER EVALUATION` pending benchmarking.)*

## 3. Context and Problem
QueryMind AI targets both **Oracle** and **PostgreSQL** (`SRS` §1.1, FR-02). As documented in `AGENTS.md` §5–§6, these engines differ fundamentally in connection addressing, network redirect mechanics (Oracle TNS/SCAN vs PostgreSQL wire protocol), catalog views (`ALL_*` vs `pg_catalog`/`information_schema`), empty-string vs `NULL` semantics, identifier casing and byte limits (30/128 vs 63), bind parameter syntax (`:name` vs `$1`), transaction failure atomicity (statement-level vs PostgreSQL `25P02` aborted transaction), pool session reset (`DISCARD ALL`), server-side cancellation (`OCIBreak` vs `PQcancel`), and error codes (`ORA-*` vs `SQLSTATE`).

Using a generic ORM or leaking engine assumptions into core business services causes silent bugs, broken metadata discovery, and security vulnerabilities (such as `ORA-01453` on `SET TRANSACTION READ ONLY` or driver SSRF via unparsed connect strings).

## 4. Decision or Proposed Direction
Define a **Common Database Connectivity Interface** consumed by `C5` (Connection Management), `C6` (Schema Intelligence), and `C14` (SQL Execution Engine), implemented by two strictly isolated adapters:
- **Component 15 (`Oracle Database Adapter`)**
- **Component 16 (`PostgreSQL Database Adapter`)**

Key architectural rules:
1. **Strict Engine Isolation:** All dialect catalog queries, session-state resets, bind-parameter binders (for internal/metadata queries), driver-level cursor fetch caps (`maxRows + 1`), server-side query cancellation, error code normalization, and read-only transaction initialization remain encapsulated inside `C15` and `C16`.
2. **Structured Connection Addressing Only:** Connection profiles accept discrete validated fields (host, port, service/SID or DB name, TLS mode, `search_path`) and explicitly reject arbitrary raw TNS descriptors or multi-host connection strings to protect Web MVP SSRF egress controls (`§6.3`).
3. **Tenant-Isolated Connection Pooling & Eviction:** Pools are keyed by `(workspaceId, connectionId, credentialVersion)` under global open-connection caps, perform mandatory session reset on return, and forcibly evict physical connections on rollback/cancellation/reset failure or `INDETERMINATE` commit states.
4. **Web MVP vs. Desktop Connectivity Separation:** Web MVP supports remote network-accessible connections only; Phase 3 Desktop adds native local database connectors behind the same core adapter contracts.

## 5. Alternatives Considered
1. **Generic ORM / Cross-DB Query Builder Layer:** Relying on an ORM to treat Oracle and PostgreSQL identically. *(Rejected: obscures dialect introspection, read-only transaction semantics, `OCIBreak`/`PQcancel`, and `DISCARD ALL` control.)*
2. **Single Monolithic Database Service with `if/else` Engine Branches:** Mixing Oracle and PostgreSQL SQL strings and driver calls inside `C6` and `C14`. *(Rejected: high coupling and regression risk.)*

## 6. Advantages and Disadvantages

### Advantages
- **Zero Cross-Engine Contamination:** Oracle-specific behavior (`''` as `NULL`, `PLAN_TABLE` fallback, `ORA-01453` clean-tx rule, `ALL_SYNONYMS`) never corrupts PostgreSQL logic and vice versa.
- **Full Control Over Security & Timeouts:** Thin driver adapters allow direct enforcement of TLS, socket-level SSRF IP checks, `autocommit = false`, server-side query cancellation, and driver fetch caps without post-approval SQL rewriting.
- **Future Extensibility:** Adding a third SQL engine in future phases requires only a new adapter implementation (`SRS` NFR-07).

### Disadvantages
- **Dual Adapter Implementation Effort:** Every canonical introspection, cancellation, and pooling capability must be implemented and tested independently for both Oracle and PostgreSQL (`AGENTS.md` §6).

## 7. Security and Privacy Implications
- Enforces **parameterized queries** on all internal application and metadata introspection queries (`AGENTS.md` §6).
- Prevents credential leakage via transient pool decryption, immediate pool drainage on credential update/deletion, and strict error sanitization (`§5.4.1`) before errors reach users or AI.
- Mitigates remote SSRF via structured connection DTOs, DNS-rebinding checks, and benchmark verification of Oracle listener/SCAN redirect handling (`TECHNOLOGY_EVALUATION.md` §E).

## 8. Performance and Scalability Implications
- Per-connection pooling avoids expensive TLS/TCP handshake overhead on every metadata probe or query while global pool caps and LRU eviction protect backend memory and target database connection limits.
- Driver-level bounded cursor fetching (`maxRows + 1`) caps memory usage without rewriting user-approved SQL.

## 9. Consequences
- **Positive:** High reliability and predictability across two markedly different enterprise database platforms; clean testability against independent Oracle and PostgreSQL test suites (`SRS` §9).
- **Negative:** Requires maintaining parallel integration test environments for both Oracle and PostgreSQL.

## 10. Revisit Conditions
Revisit if:
1. Driver benchmarking reveals that listener/SCAN redirects in a candidate Oracle driver cannot be intercepted or disabled under Web MVP SSRF rules, requiring an egress-proxy or driver change.
2. Future desktop local connectors require OS-specific IPC/socket extensions to the common adapter interface.

## 11. References
- `AGENTS.md`: §4, §5 (Database Support), §6 (Database Engineering Standards)
- `docs/requirements/SRS.md`: FR-02, FR-03, FR-10, FR-11, NFR-01, NFR-03, NFR-05, §8, §9
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §3 (`C5`, `C6`, `C14`, `C15`, `C16`), §6 (Database Connectivity Architecture), §8.5, §13
