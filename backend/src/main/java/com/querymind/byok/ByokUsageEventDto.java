package com.querymind.byok;

import java.time.Instant;

public record ByokUsageEventDto(
        String id,
        String credentialId,
        String eventType,
        String outcome,
        String modelName,
        String connectionId,
        String sessionId,
        Long latencyMs,
        String errorCode,
        Instant createdAt
) {
    public static ByokUsageEventDto from(ByokUsageEventEntity e) {
        return new ByokUsageEventDto(
                e.getId(),
                e.getCredentialId(),
                e.getEventType(),
                e.getOutcome(),
                e.getModelName(),
                e.getConnectionId(),
                e.getSessionId(),
                e.getLatencyMs(),
                e.getErrorCode(),
                e.getCreatedAt()
        );
    }
}
