# ADR-002: Provider-Independent AI Gateway and Usage Mode Abstraction

## 1. ADR Number and Title
**ADR-002:** Provider-Independent AI Gateway and Usage Mode Abstraction

## 2. Status
**PROPOSED** *(Gateway and adapter pattern proposed; concrete AI providers, models, and local inference runtimes remain `UNDER EVALUATION` pending benchmarking.)*

## 3. Context and Problem
QueryMind AI must support three distinct AI usage modes across its product lifecycle (`SRS` FR-05):
1. **Mode A — QueryMind API:** Platform-managed cloud credentials with a one-time server-enforced trial credit allowance (Web MVP & Desktop online).
2. **Mode B — Bring Your Own Key (BYOK):** User-supplied cloud provider credentials isolated per user/workspace (Web MVP & Desktop).
3. **Mode C — Local AI:** Locally running models without external cloud transmission (Phase 3 Windows/macOS Desktop only; explicitly excluded from Web MVP).

Hardcoding a single LLM vendor SDK or model identifier into SQL generation logic violates `AGENTS.md` §4–§5, prevents fair model benchmarking (`SRS` FR-06, §8), risks leaking platform keys, and makes Local AI integration brittle.

## 4. Decision or Proposed Direction
Introduce a unified **AI Gateway (`C7`)** paired with stateless **Provider Adapters (`C8`)** and a **Prompt & Context Management (`C9`)** layer:
- **Uniform Contract:** All adapters accept a normalized inference request (`traceId`, `mode`, `providerId`, `modelId`, `dialect`, `systemInstruction`, `contextMessages`, `userPrompt`, `responseSchema`, `maxTokens`, `timeoutMs`) and return a normalized structured response (`sql`, `explanation`, `needsClarification`, `clarificationQuestions`, `usageMetrics`) plus a strict 3-class error taxonomy (`PROVIDER_ERROR`, `QUOTA_ERROR`, `APPLICATION_ERROR`).
- **Strict Mode Isolation:** `C7` resolves active mode, delegates atomic trial credit reservation (`C19`) for Mode A, injects transiently decrypted BYOK keys for Mode B, or invokes local runtime discovery/execution inside Desktop Local Core for Mode C.
- **No Silent Fallback:** Exhausted Mode A trial credits never silently fall back to platform-paid inference (`SRS` FR-16); failed Phase 3 Local AI calls never silently fall back to cloud AI (`SRS` NFR-02).
- **Three-Tier Model Catalogue (`SRS` FR-06):** Separates provider-published specs (refreshed via docs/APIs, not solely hardcoded lists), QueryMind measured benchmark scores, and live user metrics.

## 5. Alternatives Considered
1. **Direct Vendor SDK Calls in SQL Generation Engine:** Coupling prompt orchestration directly to one cloud provider's API format.
2. **External Third-Party Proxy Service Only:** Deploying a standalone LLM proxy microservice outside the application core.
3. **Browser-Direct BYOK Calls:** Calling AI provider APIs directly from frontend browser code.

## 6. Advantages and Disadvantages

### Advantages
- **Vendor Replaceability & Benchmarking:** Supports side-by-side offline and online evaluation across cloud and local models without rewriting prompt logic or SQL governance (`SRS` §8, §10).
- **Consistent Security & Quota Enforcement:** Centralizes prompt-injection isolation, DB error sanitization (`§5.4.1`), trial credit holds (`C19`), and secret handling behind one backend boundary.
- **Web-to-Desktop Continuity:** Phase 3 Local AI plugs into the exact same `C8` adapter contract.

### Disadvantages
- **Least-Common-Denominator Risk:** Normalization must carefully preserve provider-specific capabilities (e.g., structured JSON output enforcement, context window sizes) via Model Catalogue capability flags rather than dropping useful features.
- **Adapter Maintenance:** Each newly onboarded cloud provider or local runtime requires maintaining a dedicated adapter and error mapper.

## 7. Security and Privacy Implications
- **No Credential Exposure:** Platform API keys remain strictly inside the cloud backend secret boundary (never shipped to browsers or desktop binaries; Desktop `QueryMind API` routes through `CloudAPI`).
- **No DB Secrets or Raw Errors to AI:** `C9` enforces that database credentials never reach AI providers and raw DB errors undergo deterministic sanitization (`§5.4.1`) before external transmission.
- **Indirect Prompt Injection Defense:** Schema comments and sanitized error summaries are isolated as untrusted data blocks separate from system instructions.
- **Local-First Desktop Privacy:** Mode C guarantees zero external network transmission when selected.

## 8. Performance and Scalability Implications
- Enforces token/context budget trimming prior to dispatch (`C9`), preventing oversized requests and avoidable latency/cost spikes.
- Stateless `C8` adapters scale horizontally with the backend; configurable per-request timeouts prevent slow AI vendors from exhausting worker threads.
- Model-level latency, token usage, and error rates feed directly into `C21` (`Monitoring & Observability`) for live comparison.

## 9. Consequences
- **Positive:** Clean path to multi-provider support, fair benchmarking (`TECHNOLOGY_EVALUATION.md`), and Phase 3 Local AI.
- **Negative:** Requires disciplined structured-output parsing and fallback clarification handling across models of varying capability.

## 10. Revisit Conditions
Revisit if:
1. A provider requires multi-modal or streaming-tool protocols incompatible with the normalized synchronous/streaming request contract.
2. Evaluation benchmarks indicate vendor-specific prompt dialects or tool-calling features must be exposed via optional capability extensions.

## 11. References
- `AGENTS.md`: §4, §5 (AI Provider Architecture, Privacy)
- `docs/requirements/SRS.md`: §2.1–§2.5, FR-04, FR-05, FR-06, FR-07, FR-15, FR-16, NFR-01, NFR-02, §8, §10
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §3 (`C7`, `C8`, `C9`, `C10`), §4.1 (Diagram 3), §5 (AI Architecture), §9 (#1, #3, #4, #11), §11.1–§11.2, §12.1, §13
