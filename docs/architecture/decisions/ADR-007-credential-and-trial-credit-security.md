# ADR-007: Credential Protection and Atomic Trial Credit Security

## 1. ADR Number and Title
**ADR-007:** Credential Protection and Atomic Trial Credit Security

## 2. Status
**PROPOSED** *(Security invariants and atomic reservation model are `PROPOSED` aligned with `SRS` FR-16, NFR-01, NFR-02, and `AGENTS.md` §5; specific KMS/encryption libraries and trial credit accounting policies remain `UNDER EVALUATION`.)*

## 3. Context and Problem
QueryMind AI manages highly sensitive secrets—database credentials, user-owned BYOK AI keys, and platform-owned AI keys—as well as a one-time server-enforced trial credit allowance (`SRS` FR-16). Naive storage or quota checks introduce severe risks:
- Ciphertext swapping across users/workspaces if encryption lacks authenticated tenant binding.
- Stale secrets persisting in memory pools or caches after credential rotation or deletion.
- Concurrent AI requests bypassing one-time trial limits via check-then-act race conditions, or retries double-charging users.
- Silent fallback from exhausted trial credits to platform-paid inference (`AGENTS.md` §5).
- Unintended synchronization of local desktop BYOK credentials to cloud storage.

## 4. Decision or Proposed Direction
1. **AEAD Envelope Encryption with Tenant/Resource AAD (Cloud):** Encrypt all stored database credentials and cloud BYOK keys using envelope encryption with an appropriate AEAD construction (`library & KMS UNDER EVALUATION`), binding ciphertext via **Additional Authenticated Data (AAD)** to `(workspaceId, userId, resourceId)`.
2. **Lifecycle, Eviction & Desktop Default:** Support key rotation and revocation; immediately evict cached secrets and drain/close connection pools on credential update or deletion. On Phase 3 Desktop, store BYOK and local DB credentials in the **OS secure credential store by default with zero automatic cloud synchronization**.
3. **Atomic Trial Credit Reservation & Idempotency (`C19`):** Replace check-then-deduct with:
   - Server-side one-time eligibility and anti-abuse checks prior to issuance (`UNDER EVALUATION`).
   - **Atomic pre-inference credit reservation** issuing a unique `reservationId` + request `idempotencyKey` under per-user concurrency control.
   - **Idempotent settlement** upon completion, **refund/release** on unbilled provider failures, and configurable accounting policy for provider-billed but AST/policy-rejected generations (`UNDER EVALUATION`).
   - Hard atomic rejection (`QUOTA_EXHAUSTED`) at zero balance—**never** silently falling back to platform-paid inference.
4. **Decoupled Audit Retention (`§10.1`):** Deleting a connection or workspace purges all credentials and sensitive endpoints while preserving immutable, redacted `Audit Event` snapshots and `Usage Ledger` accountability records.

## 5. Alternatives Considered
1. **Plain Database-Column Encryption Without AAD:** Vulnerable to cross-row ciphertext substitution if application/DB access checks are bypassed.
2. **Post-Inference Credit Deduction Only:** Allows parallel concurrent requests to exceed one-time trial credits before deductions commit.
3. **Automatic Cloud Sync of Desktop BYOK Keys:** Violates local-first user expectations and expands blast radius of cloud compromises.

## 6. Advantages and Disadvantages

### Advantages
- **Cryptographic Cross-Tenant Binding:** AAD prevents ciphertext transplantation across workspaces, users, or resources.
- **Race-Free & Retry-Safe Trial Enforcement:** Atomic holds + idempotency keys eliminate parallel bypasses and retry double-charges.
- **Clean Deletion Semantics:** Purges secrets completely on user deletion without breaking compliance audit trails.

### Disadvantages
- **Reservation Lifecycle Complexity:** Requires handling reservation TTL expiry and reconciliation if worker processes crash mid-inference.
- **Configurable Policy Tuning Needed:** Anti-abuse eligibility thresholds and credit unit weights require deliberate policy design before MVP launch (`SRS` §12).

## 7. Security and Privacy Implications
- Guarantees platform AI keys never reach browsers or desktop installers (`§9 #1`, `§11.1`).
- Guarantees database passwords and BYOK keys are never returned in API responses, logged, or sent to AI providers (`§9 #3`, `#4`, `#10`).
- Protects against replay/double-grant trial abuse via unique grant constraints and administrative review hooks (`§5.2`).

## 8. Performance and Scalability Implications
- Transient secret caching (with mandatory immediate eviction on update/delete) minimizes KMS round trips along hot execution paths.
- Per-user atomic reservation locks/transactions localize contention to single-user concurrency rather than global ledger locking.

## 9. Consequences
- **Positive:** Satisfies `SRS` FR-01, FR-02, FR-05, FR-14, FR-16, NFR-01, NFR-02, and `AGENTS.md` §5/§9 simultaneously.
- **Negative:** Requires implementing explicit reservation reaper/expiration handling and KMS/AEAD benchmarking during foundation phases.

## 10. Revisit Conditions
Revisit if:
1. Trial credit accounting model benchmarking chooses token-weighted vs request-count units with distinct pre-reservation estimation needs.
2. KMS/HSM evaluation identifies latency bottlenecks requiring regional envelope-key caching policies.

## 11. References
- `AGENTS.md`: §2B, §5 (AI Provider Architecture, Privacy), §9
- `docs/requirements/SRS.md`: FR-01, FR-02, FR-05, FR-14, FR-16, NFR-01, NFR-02, §12
- `docs/architecture/LOGICAL_ARCHITECTURE.md`: §3 (`C5`, `C19`, `C20`), §4.1, §5.2, §6.3, §9 (#1, #4, #6, #10), §10, §10.1, §11.1–§11.2, §13
