package com.querymind.audit;

import org.slf4j.MDC;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records immutable, redacted security and lifecycle audit events (Component 20).
 */
@Service
public class AuditService {

    private final AuditEventRepository auditEventRepository;

    public AuditService(AuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    /**
     * Persists an audit event in an independent transaction so security denials and failures
     * are retained even when the caller's transaction rolls back.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public AuditEventEntity recordEvent(
            String workspaceId,
            String connectionId,
            String actorUserId,
            String eventType,
            String outcome,
            String connectionEngine,
            String connectionLabel,
            String detailsJson
    ) {
        String traceId = MDC.get("traceId");
        AuditEventEntity event = new AuditEventEntity(
                workspaceId,
                connectionId,
                actorUserId,
                eventType,
                outcome,
                connectionEngine,
                connectionLabel,
                traceId,
                detailsJson
        );
        return auditEventRepository.save(event);
    }
}
