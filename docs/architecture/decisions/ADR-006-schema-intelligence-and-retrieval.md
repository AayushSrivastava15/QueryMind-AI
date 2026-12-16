# ADR-006: Schema Intelligence Normalization and Pluggable Retrieval Strategy

## 1. ADR Number and Title
**ADR-006:** Schema Intelligence Normalization and Pluggable Retrieval Strategy

## 2. Status
**UNDER EVALUATION** *(Canonical schema graph boundary and pluggable retrieval interface are `PROPOSED`; retrieval strategy, embedding model, and vector storage remain `UNDER EVALUATION` pending benchmarking per `SRS` §8, §10, §12.)*

## 3. Context and Problem
Enterprise Oracle and PostgreSQL databases frequently contain hundreds of tables, views, materialized views, synonyms, enums, and columns. Sending an entire database catalog into every LLM prompt wastes tokens, degrades SQL generation accuracy, and can exceed model context windows (`SRS` FR-03, FR-07). Conversely, naive keyword matching misses domain synonyms, while premature adoption of a dedicated vector database or proprietary embedding model violates `AGENTS.md` §4 and adds operational complexity before benchmarking (`SRS` §10 target: `>= 90%` schema linking accuracy).

## 4. Decision or Proposed Direction
Group schema discovery, canonical normalization, logical indexing, and minimal-slice retrieval inside **Component 6 (`Database Metadata and Schema Intelligence`)** behind a **pluggable retrieval interface**:
- **Canonical Logical Schema Graph:** Adapters (`C15`/`C16`) extract accessible catalog objects (`SRS` FR-03, including Oracle views/materialized views/cycle-guarded synonyms and PG enums, plus untrusted-tagged comments) into one engine-agnostic graph partitioned strictly by `(workspaceId, connectionId, schemaVersion)`.
- **Pluggable Retrieval Strategy (`UNDER EVALUATION`):** Expose a clean retrieval contract (`retrieveSchemaSlice(connectionId, question, dialect, tokenBudget)`) so benchmarking (`TECHNOLOGY_EVALUATION.md` §C) can compare:
  1. Compact full-schema injection (baseline for small schemas)
  2. Lexical / BM25 + 1-to-N FK graph expansion
  3. Dense semantic retrieval + FK graph expansion
  4. Hybrid lexical + dense semantic + reranking
- **Single-Flight Refresh & Drift Invalidation:** Coalesce concurrent schema refresh calls per connection, apply configurable TTLs, and invalidate cached metadata automatically on schema-drift execution errors (`ORA-00942` / `42P01`).

## 5. Alternatives Considered
1. **Always Inject Full Schema into Every Prompt:** Simple, zero indexing, but fails on medium/large schemas and inflates token cost/latency.
2. **Hard-Locking a Specific Vector DB and Embedding Model Upfront:** Introduces unbenchmarked infrastructure, tenant-isolation complexity, and Phase 3 Desktop offline packaging friction.

## 6. Advantages and Disadvantages

### Advantages
- **Benchmark-Driven Selection:** Allows quantitative comparison against `>= 90%` schema linking accuracy, latency, and token reduction before committing to embeddings or vector storage (`SRS` §10).
- **FK-Aware Accuracy:** Combining retrieval candidates with foreign-key graph traversal supplies required join columns even when intermediate join tables are not named in the user prompt.
- **No Lock-In:** Supports lightweight lexical/in-process indexing in Phase 1 MVP if benchmarks validate it, while enabling Phase 2 RAG upgrades cleanly.

### Disadvantages
- **Delayed Finalization of Retrieval Stack:** Requires building an evaluation harness and curated schema-linking benchmark datasets before locking Phase 2 retrieval infrastructure.

## 7. Security and Privacy Implications
- **Metadata-Only Boundary:** Component 6 never reads, caches, or transmits confidential table row data.
- **Strict Tenant/Dialect Isolation:** Indexes and retrieval queries are partitioned by `(workspaceId, connectionId)`; Oracle metadata never leaks into PostgreSQL prompts or across workspaces.
- **Untrusted Comment Framing:** Table/column comments extracted for schema linking are explicitly marked untrusted and sanitized (`§5.4.1`) to block indirect prompt injection.

## 8. Performance and Scalability Implications
- **Thundering-Herd Prevention:** Single-flight refresh protection + configurable cooldown prevents concurrent users from overloading target database system catalogs.
- **Token & Latency Reduction:** Minimized schema slices reduce AI prompt size, inference latency, and Phase 1 trial credit burn.

## 9. Consequences
- **Positive:** Prevents premature vector-DB sprawl; keeps Phase 3 Desktop offline schema retrieval feasible without mandatory cloud vector services.
- **Negative:** Requires maintaining canonical metadata versioning and cache invalidation hooks across connection updates and schema-drift execution errors.

## 10. Revisit Conditions
Revisit once retrieval benchmarking (`TECHNOLOGY_EVALUATION.md` §C) produces empirical results across small, medium, and large multi-table Oracle and PostgreSQL schemas, or when Phase 3 offline desktop memory/footprint constraints are tested.

## 11. References
- `AGENTS.md`: §4, §5 (Privacy), §6
- `docs/requirements/SRS.md`: FR-03, FR-04, FR-07, §2.2, §7 (#6, #7), §8, §10, §12
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §3 (`C6`), §5.4.1, §6.2, §7 (Schema Intelligence and Retrieval Architecture), §13
