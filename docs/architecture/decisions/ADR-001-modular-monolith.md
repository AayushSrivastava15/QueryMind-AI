# ADR-001: Modular Monolith as the Initial Backend Architecture

## 1. ADR Number and Title
**ADR-001:** Modular Monolith as the Initial Backend Architecture

## 2. Status
**PROPOSED** *(Pending formal owner approval and architecture benchmarking; not yet `ACCEPTED`.)*

## 3. Context and Problem
QueryMind AI requires strict enforcement of multi-stage security invariants on every user query: authentication, workspace ownership checks, schema metadata retrieval, untrusted AI SQL generation, recursive AST parsing, deterministic policy checks, atomic single-use human approval claiming, immediate pre-execution revalidation, and transactional database execution.

At the same time, the product must launch first as a cloud-hosted Web MVP (`SRS` §2.1), evolve into an advanced web platform (`SRS` §2.2), and extend into a Windows/macOS Desktop application (`SRS` §2.3) sharing core contracts. Both `SRS` §7 and `AGENTS.md` §4 advise against premature microservices unless formally justified.

## 4. Decision or Proposed Direction
Adopt a **Modular Monolith** (`PROPOSED`) as the initial backend architectural style for Phase 1 (Web MVP) and Phase 2 (Advanced Web Platform).

Within a single deployable backend runtime, modules are organized around strict internal domain boundaries with explicit in-process interfaces (matching Components 2–21 in `LOGICAL_ARCHITECTURE.md`):
- Edge, Identity, and Workspace Control (`C2`, `C3`, `C4`)
- Connection and Schema Control (`C5`, `C6`)
- Probabilistic AI Subsystem (`C7`, `C8`, `C9`, `C10`, `C19`)
- Deterministic SQL Governance and Execution (`C11`, `C12`, `C13`, `C14`, `C15`, `C16`)
- Results, Analytics, Audit, and Observability (`C17`, `C18`, `C20`, `C21`)

Cross-module dependencies must remain acyclic (enforced via Application API `C3` and Execution Engine `C14` orchestration) so internal modules can be extracted later if warranted, and so Phase 3 Desktop can embed the same core governance/validation contracts inside `Desktop Local Core`.

## 5. Alternatives Considered
1. **Distributed Microservices from Day 1:** Independent network-deployed services for Auth, Schema Retrieval, AI Gateway, SQL Parser/Policy, Approval Manager, and Database Execution.
2. **Serverless Function-per-Endpoint Architecture:** Stateless FaaS functions backed by external queues and distributed caches.
3. **Unstructured Monolith:** Single codebase without enforced internal module boundaries or interface separation.

## 6. Advantages and Disadvantages

### Advantages
- **Transactional & Security Integrity:** AST validation, approval claiming (`APPROVED` → `EXECUTING`), pre-execution revalidation, and DB execution coordination share deterministic ACID/in-process guarantees without distributed two-phase commit complexity.
- **Lower Latency & Operational Simplicity:** Eliminates inter-service RPC serialization overhead, service mesh management, and distributed debugging during MVP delivery.
- **Desktop Portability:** Clean modular core boundaries translate directly to the Phase 3 `Desktop Local Core` process without packaging a microservice cluster onto user laptops.

### Disadvantages
- **Single-Runtime Coupling Risk:** Without disciplined dependency enforcement, developers could introduce shortcuts across module boundaries.
- **Coarse Independent Scaling:** Heavy workloads (e.g., Phase 2 dense retrieval or offline benchmarking) share compute resources with core API handlers unless isolated into worker processes or extracted services later.

## 7. Security and Privacy Implications
- Reduces internal network attack surface (no plaintext internal service-to-service traffic carrying decrypted credentials or SQL payloads between microservices).
- Enforces the trust firewall between untrusted AI generation (`C10`) and deterministic SQL governance (`C11`–`C14`) cleanly in code without distributed TOCTOU windows between separate approval and execution services.
- Keeps credential decryption strictly transient inside one tightly controlled runtime memory space.

## 8. Performance and Scalability Implications
- Zero inter-service network hops along the critical request path (auth → schema slice → AI → AST/policy → preview; approval → revalidation → DB execution).
- Horizontal scaling of stateless API/governance workers remains straightforward once persistent state (approvals, trial ledger, audit events, metadata cache) is externalized to the operational store (`UNDER EVALUATION`).
- Phase 2 compute-intensive retrieval indexing or benchmark evaluation jobs can run as isolated background workers without invalidating the modular monolith core.

## 9. Consequences
- **Positive:** Faster, safer Phase 1 MVP delivery; straightforward local debugging and integration testing; reusable core for Phase 3 Desktop.
- **Negative / Discipline Required:** Requires architectural boundary tests/linting to prevent circular dependencies, direct database-adapter calls from AI modules, or bypassed approval gates.

## 10. Revisit Conditions
Revisit this proposal if any of the following occur:
1. Phase 2 retrieval/vector indexing or evaluation workloads create measurable resource contention that cannot be isolated via worker processes.
2. Enterprise scaling requires independent deployment/autoscaling SLAs for AI Gateway or Schema Intelligence.
3. Independent team ownership grows to require separate release cadences per subsystem.

## 11. References
- `AGENTS.md`: §4 (Architecture and Technology Discipline)
- `docs/requirements/SRS.md`: §2.1–§2.3, §7 (Logical Architecture), §11 (Deployment Strategy), §12 (Open Architectural Decisions)
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §1.2–§1.4, §3 (Diagram 2 & Component Architecture), §11 (Deployment Architecture), §13 (Trade-offs)
