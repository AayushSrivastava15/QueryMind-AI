package com.querymind.byok;

import java.time.Duration;
import java.time.Instant;

/**
 * Safe public projection of a saved BYOK key.
 * Never exposes encrypted ciphertext, IV, or plaintext API key.
 */
public record ByokCredentialDto(
        String id,
        String workspaceId,
        String label,
        String providerType,
        String baseUrl,
        String modelName,
        String keyFingerprint,
        String maskedHint,
        boolean active,
        String status,
        long usageCount,
        long uptimeSeconds,
        Instant lastUsedAt,
        String lastUsedStatus,
        String lastErrorCode,
        Instant createdAt,
        Instant updatedAt,
        Instant revokedAt
) {
    public static ByokCredentialDto from(ByokCredentialEntity e) {
        Instant end = e.getRevokedAt() != null ? e.getRevokedAt() : Instant.now();
        long uptimeSeconds = Math.max(0L, Duration.between(e.getCreatedAt(), end).getSeconds());
        return new ByokCredentialDto(
                e.getId(),
                e.getWorkspaceId(),
                e.getLabel(),
                e.getProviderType(),
                e.getBaseUrl(),
                e.getModelName(),
                e.getKeyFingerprint(),
                e.getMaskedHint(),
                e.isActive(),
                e.getStatus(),
                e.getUsageCount(),
                uptimeSeconds,
                e.getLastUsedAt(),
                e.getLastUsedStatus(),
                e.getLastErrorCode(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getRevokedAt()
        );
    }
}
