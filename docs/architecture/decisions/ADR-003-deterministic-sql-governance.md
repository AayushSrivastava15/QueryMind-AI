# ADR-003: Deterministic SQL Governance, AST Validation, and Human Approval Separation

## 1. ADR Number and Title
**ADR-003:** Deterministic SQL Governance, AST Validation, and Human Approval Separation

## 2. Status
**PROPOSED** *(Mandatory security invariants are established by `AGENTS.md` §5 and `SRS` FR-08–FR-11; architectural realization is `PROPOSED` for review; concrete SQL parser selection remains `UNDER EVALUATION`.)*

## 3. Context and Problem
AI-generated SQL is probabilistic and untrusted (`AGENTS.md` §5). It can hallucinate objects, generate multi-statement injection payloads, embed destructive writes inside seemingly benign statements (e.g., PostgreSQL writable CTEs), invoke side-effecting host functions, or omit `WHERE` predicates on `UPDATE`/`DELETE`. Regex-based filters cannot reliably parse nested SQL dialects across Oracle and PostgreSQL (`SRS` FR-08). Furthermore, previewed SQL can become stale or unsafe if modified by a user, if connection configuration changes, or if permissions drift before execution (TOCTOU).

## 4. Decision or Proposed Direction
Enforce a **deterministic, fail-closed SQL governance pipeline** completely independent of AI generation:
1. **Independent Orchestration:** Application API (`C3`) orchestrates `C10` (untrusted generation) → `C11` (AST parsing) → `C12` (deterministic policy) → `C13` (approval binding) as separate decoupled stages; `C10` cannot approve or execute SQL.
2. **Dialect-Aware Recursive AST Parsing (`C11`):** Parse SQL using explicit `Oracle` or `PostgreSQL` grammar (`parser UNDER EVALUATION`) with **mandatory recursive full-AST traversal** across all CTEs, subqueries, set branches, expressions, and function calls—rejecting ambiguous syntax, multi-statement payloads, procedural blocks, and unverified schema objects.
3. **Deterministic MVP Policy Engine (`C12`):** Allow only `SELECT`, `INSERT`, `UPDATE`, and `DELETE` under explicit connection permissions; unconditionally block DDL, admin SQL, writable CTEs, `SELECT INTO`, `MERGE`, and `SELECT ... FOR UPDATE`; block dangerous built-in/host-access functions; restrict system catalogs via explicit allowlist; detect missing/tautological `WHERE` predicates on writes and anomalous predicates on `SELECT`.
4. **Immutable Byte-for-Byte Approval Binding (`C13`):** Canonicalization and optional SQL row-limit insertion occur *before* preview; approvals bind exact SQL, AST hash, `connectionId`, `connectionConfigVersion`, target fingerprint, `userId`, policy snapshot, and TTL; any edit, config change, or connection switch immediately invalidates prior approval.
5. **Atomic Execution Claim & Pre-Execution Revalidation (`C14`):** Execution atomically transitions `APPROVED` → `EXECUTING` → `CONSUMED` (with idempotency key), immediately re-runs `C11` and `C12`, runs `SELECT` inside DB-enforced read-only transactions (`BEGIN READ ONLY` / `SET TRANSACTION READ ONLY` after clean transaction start), disables `autocommit` on writes, checks affected rows pre-commit, and never retries `INDETERMINATE` writes.

## 5. Alternatives Considered
1. **Regex / Keyword Blocklist Validation:** Fast pattern matching without full grammar parsing. *(Rejected by `SRS` FR-08 and `AGENTS.md` §5 as bypassable.)*
2. **AI Self-Critique / LLM Guardrail Model Only:** Using a second LLM prompt to judge SQL safety. *(Rejected as probabilistic and bypassable via prompt injection.)*
3. **Database-Permissions-Only Enforcement:** Sending raw AI SQL directly to the database without application-layer AST parsing or human approval. *(Rejected: violates explicit approval, write-safety warnings, and multi-layer defense.)*

## 6. Advantages and Disadvantages

### Advantages
- **Eliminates Regex & Root-Node Bypasses:** Recursive AST traversal catches nested writable CTEs, hidden functions, and dialect-specific quoting tricks.
- **Eliminates TOCTOU & Replay Attacks:** `connectionConfigVersion` binding, byte-for-byte preview equality, atomic single-use `EXECUTING` claim, and immediate pre-execution revalidation protect against stale or tampered execution.
- **Clear Auditability:** Deterministic decisions and state transitions produce unambiguous, reproducible security audit logs (`C20`).

### Disadvantages
- **Parser Complexity Across Dialects:** Maintaining high grammar fidelity for both Oracle (legacy `(+)` joins, `q'[...]'`, 30/128-byte identifiers) and PostgreSQL (`$$...$$`, JSONB `?`/`?|`/`?&`, `search_path`) increases benchmarking and adapter validation effort.
- **False-Positive Risk on Valid Complex Queries:** Fail-closed parsing may reject valid vendor-specific syntax until grammar coverage is verified.

## 7. Security and Privacy Implications
- Enforces `100%` prohibited-operation blocking as a target invariant (`SRS` §10) independent of LLM model quality.
- Protects against Oracle `PRAGMA AUTONOMOUS_TRANSACTION` UDF side effects inside `SELECT` via deterministic function allowlisting/denylisting + DB least privilege.
- Database-level least-privilege accounts (`SRS` §3.2, NFR-01) remain the final enforcement boundary beneath application controls.

## 8. Performance and Scalability Implications
- Deterministic in-process AST parsing and policy checks add minimal millisecond-range CPU latency compared to AI inference and remote DB round trips.
- Stateful approval claiming (`APPROVED` → `EXECUTING`) relies on atomic persistent storage transitions, remaining safe under horizontally scaled stateless API instances.

## 9. Consequences
- **Positive:** Strongest possible alignment with `AGENTS.md` §5 and `SRS` FR-08–FR-11; testable via deterministic unit/security suites without AI flakiness.
- **Negative:** Requires disciplined SQL parser benchmarking (`TECHNOLOGY_EVALUATION.md` §B) before selecting an AST parser implementation.

## 10. Revisit Conditions
Revisit if:
1. Phase 2+ requirements expand approved scope to controlled DDL or stored-procedure workflows (requiring an explicit new ADR and security review).
2. Benchmarking shows no single parser covers both Oracle and PostgreSQL edge cases adequately, requiring dual dialect-specific parser libraries behind `C11`.

## 11. References
- `AGENTS.md`: §2C, §5 (SQL Generation and Execution)
- `docs/requirements/SRS.md`: FR-08, FR-09, FR-10, FR-11, NFR-01, §10
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §3 (`C11`–`C14`), §4.1–§4.2, §6.2, §8 (SQL Governance and Security Architecture)
