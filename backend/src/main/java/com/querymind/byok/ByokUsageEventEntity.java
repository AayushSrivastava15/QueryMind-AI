package com.querymind.byok;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "byok_usage_events")
public class ByokUsageEventEntity {

    @Id
    @Column(name = "id", nullable = false, length = 36)
    private String id;

    @Column(name = "credential_id", nullable = false, length = 36)
    private String credentialId;

    @Column(name = "workspace_id", nullable = false, length = 36)
    private String workspaceId;

    @Column(name = "actor_user_id", nullable = false, length = 36)
    private String actorUserId;

    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType;

    @Column(name = "outcome", nullable = false, length = 20)
    private String outcome;

    @Column(name = "model_name", length = 120)
    private String modelName;

    @Column(name = "connection_id", length = 36)
    private String connectionId;

    @Column(name = "session_id", length = 36)
    private String sessionId;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "latency_ms")
    private Long latencyMs;

    @Column(name = "error_code", length = 64)
    private String errorCode;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ByokUsageEventEntity() {
    }

    public ByokUsageEventEntity(
            String credentialId,
            String workspaceId,
            String actorUserId,
            String eventType,
            String outcome,
            String modelName,
            String connectionId,
            String sessionId,
            Long latencyMs,
            String errorCode
    ) {
        this.id = UUID.randomUUID().toString();
        this.credentialId = credentialId;
        this.workspaceId = workspaceId;
        this.actorUserId = actorUserId;
        this.eventType = eventType;
        this.outcome = outcome;
        this.modelName = modelName;
        this.connectionId = connectionId;
        this.sessionId = sessionId;
        this.latencyMs = latencyMs;
        this.errorCode = errorCode;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getCredentialId() { return credentialId; }
    public String getWorkspaceId() { return workspaceId; }
    public String getActorUserId() { return actorUserId; }
    public String getEventType() { return eventType; }
    public String getOutcome() { return outcome; }
    public String getModelName() { return modelName; }
    public String getConnectionId() { return connectionId; }
    public String getSessionId() { return sessionId; }
    public Long getLatencyMs() { return latencyMs; }
    public String getErrorCode() { return errorCode; }
    public Instant getCreatedAt() { return createdAt; }
}
