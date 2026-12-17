package com.querymind.audit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

/**
 * Append-only security & lifecycle audit record with decoupled snapshot references (§10.1).
 * Never stores secrets, credentials, or confidential query result payloads.
 */
@Entity
@Table(name = "audit_events")
public class AuditEventEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "workspace_id", length = 36, updatable = false)
    private String workspaceId;

    @Column(name = "connection_id", length = 36, updatable = false)
    private String connectionId;

    @Column(name = "actor_user_id", length = 36, updatable = false)
    private String actorUserId;

    @Column(name = "event_type", length = 80, nullable = false, updatable = false)
    private String eventType;

    @Column(name = "outcome", length = 40, nullable = false, updatable = false)
    private String outcome;

    @Column(name = "connection_engine", length = 30, updatable = false)
    private String connectionEngine;

    @Column(name = "connection_label", length = 120, updatable = false)
    private String connectionLabel;

    @Column(name = "trace_id", length = 64, updatable = false)
    private String traceId;

    @Lob
    @Column(name = "details_json", updatable = false)
    private String detailsJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected AuditEventEntity() {
    }

    public AuditEventEntity(
            String workspaceId,
            String connectionId,
            String actorUserId,
            String eventType,
            String outcome,
            String connectionEngine,
            String connectionLabel,
            String traceId,
            String detailsJson
    ) {
        this.id = UUID.randomUUID().toString();
        this.workspaceId = workspaceId;
        this.connectionId = connectionId;
        this.actorUserId = actorUserId;
        this.eventType = eventType;
        this.outcome = outcome;
        this.connectionEngine = connectionEngine;
        this.connectionLabel = connectionLabel;
        this.traceId = traceId;
        this.detailsJson = detailsJson;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public String getId() {
        return id;
    }

    public String getWorkspaceId() {
        return workspaceId;
    }

    public String getConnectionId() {
        return connectionId;
    }

    public String getActorUserId() {
        return actorUserId;
    }

    public String getEventType() {
        return eventType;
    }

    public String getOutcome() {
        return outcome;
    }

    public String getConnectionEngine() {
        return connectionEngine;
    }

    public String getConnectionLabel() {
        return connectionLabel;
    }

    public String getTraceId() {
        return traceId;
    }

    public String getDetailsJson() {
        return detailsJson;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}
