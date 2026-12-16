# ADR-005: Phased Web-First Delivery with Shared-Core Desktop Expansion

## 1. ADR Number and Title
**ADR-005:** Phased Web-First Delivery with Shared-Core Desktop Expansion

## 2. Status
**PROPOSED** *(Phased product direction aligns with `SRS` §2 and §11; concrete frontend, desktop packaging, local inference runtime, and cloud deployment technologies remain `UNDER EVALUATION`.)*

## 3. Context and Problem
QueryMind AI must deliver a cloud-hosted **Web MVP** first (`SRS` §2.1), followed by an **Advanced Web Platform** (`SRS` §2.2), and subsequently expand into **Windows and macOS Desktop Applications** (`SRS` §2.3) that unlock Local AI inference and native local database connectivity while avoiding the cost and drift of maintaining unrelated codebases (`SRS` NFR-06).

At the same time, web and desktop environments have fundamentally different trust and connectivity capabilities: browsers cannot run local AI or access localhost databases natively, while desktop binaries must never embed QueryMind platform API credentials.

## 4. Decision or Proposed Direction
Adopt a **shared-frontend, shared-contract phased deployment architecture**:
1. **Phase 1 (Web MVP):** Cloud-hosted Web Presentation Layer (`C1`) communicating over HTTPS with the Cloud Backend (`C2`–`C21`), supporting remote Oracle/PostgreSQL connectivity, `QueryMind API` trial credits, `BYOK`, AST/policy governance, explicit approval, and tabular results. Local AI and native local DBs are excluded (`SRS` §2.5).
2. **Phase 2 (Advanced Web Platform):** Expands the cloud platform with evaluated retrieval/RAG enhancements, Online Model Catalogue & Benchmarking, execution-guided SQL correction, interactive charts/analytics (`C18`), and advanced usage/audit dashboards.
3. **Phase 3 (Windows & macOS Desktop):** Packages the **shared Presentation Layer** alongside a **Desktop Local Core** implementing the same Application API, AST parsing, policy engine, approval management, and adapter contracts (`C3`–`C20`). Extends the system with:
   - Native OS credential storage (Windows Credential Manager / macOS Keychain) for local DB and Desktop BYOK keys (no automatic cloud sync).
   - Native local database connector for localhost/local Oracle and PostgreSQL.
   - Local AI runtime adapter (`Mode C`) capable of fully offline execution with zero external network transmission.
   - **Mandatory Cloud Routing for `QueryMind API`:** Desktop requests in `QueryMind API` mode always route to `CloudAPI` so platform keys and trial ledgers never leave the cloud backend.

## 5. Alternatives Considered
1. **Build Separate Native Desktop Apps from Scratch (Swift/C#):** Independent UI and business logic per OS. *(Rejected: duplicates UI/SQL governance engineering and violates `SRS` NFR-06.)*
2. **Require Desktop Local Agent/Bridge for Web MVP:** Installing a desktop helper daemon during Phase 1 Web MVP. *(Rejected: adds onboarding friction and contradicts Web MVP remote-only scope in `SRS` §2.1.)*
3. **Cloud-Only Forever (No Desktop Phase):** *(Rejected: fails `SRS` §1.3 #10, §2.3, and privacy requirements for Local AI and local databases.)*

## 6. Advantages and Disadvantages

### Advantages
- **Code & Contract Reuse:** One UI codebase and one SQL governance specification serve Web, Windows, and macOS without duplicating policy or approval logic.
- **Clean Capability Gating:** Keeps Web MVP focused and deliverable while designing clean adapter seams for Phase 2 and Phase 3.
- **True Offline Desktop Support:** Desktop Local Core supports local identity, local AST/policy/approval, local DBs, Local AI, and local encrypted history/audit persistence (`§11.1.1`) without cloud dependency.

### Disadvantages
- **Cross-Platform Packaging Constraints:** Frontend and core runtime choices must be compatible with both browser delivery and desktop packaging (`Desktop Framework UNDER EVALUATION`).
- **Offline vs. Cloud Sync Boundary:** Requires clear separation between locally verifiable OS identity (offline) and cloud RBAC/session authentication (online), plus explicit user-opt-in sync semantics.

## 7. Security and Privacy Implications
- **Platform Secret Protection:** Platform AI keys stay exclusively in `CloudAPI`; desktop installers contain zero platform secrets.
- **Desktop BYOK Isolation:** Stored in OS secure credential storage by default with no automatic cloud synchronization (`M-1`).
- **Offline Auth Clarity:** Cloud sessions and server-side RBAC/trial credits are explicitly unavailable offline (`§11.1.1`)—local mode never spoofs cloud authorization.
- **Local-First Privacy:** When Local AI is selected, zero prompts, schemas, or errors leave the device (`SRS` NFR-02).

## 8. Performance and Scalability Implications
- Cloud Web MVP scales horizontally via stateless backend instances; Phase 3 Desktop offloads UI, AST parsing, local AI inference, and local DB execution onto user hardware (requiring pre-flight RAM/VRAM hardware checks in `§12.1`).

## 9. Consequences
- **Positive:** Eliminates parallel-product divergence while respecting web vs desktop security boundaries.
- **Negative:** Requires evaluating frontend/desktop packaging stacks carefully (`TECHNOLOGY_EVALUATION.md` §D, §F) so shared contracts run reliably in both environments.

## 10. Revisit Conditions
Revisit if:
1. Desktop packaging evaluation shows the chosen backend runtime cannot embed cleanly inside a Windows/macOS local core process without excessive footprint.
2. Offline-to-cloud workspace synchronization requirements introduce multi-device conflict resolution needs beyond optional opt-in metadata sync.

## 11. References
- `AGENTS.md`: §4, §5 (Database Support, AI Provider Architecture, Privacy)
- `docs/requirements/SRS.md`: §1.1, §2.1–§2.5, FR-02, FR-05, NFR-02, NFR-06, §11
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §2 (Diagram 1), §3 (Traceability #15), §11 (Deployment Architecture & Offline Behavior), §12.1, §13
