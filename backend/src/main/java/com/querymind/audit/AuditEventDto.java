package com.querymind.audit;

import java.time.OffsetDateTime;

/**
 * Public sanitized audit event DTO returned by the unified audit log API.
 */
public record AuditEventDto(
        String id,
        String workspaceId,
        String connectionId,
        String eventType,
        String outcome,
        String connectionEngine,
        String connectionLabel,
        String traceId,
        String detailsJson,
        OffsetDateTime createdAt
) {
    public static AuditEventDto from(AuditEventEntity e) {
        return new AuditEventDto(
                e.getId(),
                e.getWorkspaceId(),
                e.getConnectionId(),
                e.getEventType(),
                e.getOutcome(),
                e.getConnectionEngine(),
                e.getConnectionLabel(),
                e.getTraceId(),
                e.getDetailsJson(),
                e.getCreatedAt()
        );
    }
}
