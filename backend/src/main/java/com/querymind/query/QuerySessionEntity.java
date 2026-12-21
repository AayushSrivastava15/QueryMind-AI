package com.querymind.query;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

/**
 * Single-connection NL-to-SQL conversation session (§4.5).
 * Switching connections creates an isolated session so cross-connection context never leaks.
 */
@Entity
@Table(name = "query_sessions")
public class QuerySessionEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "workspace_id", length = 36, nullable = false, updatable = false)
    private String workspaceId;

    @Column(name = "connection_id", length = 36, nullable = false, updatable = false)
    private String connectionId;

    @Column(name = "owner_user_id", length = 36, nullable = false, updatable = false)
    private String ownerUserId;

    @Column(name = "title", length = 160, nullable = false)
    private String title;

    @Column(name = "status", length = 30, nullable = false)
    private String status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected QuerySessionEntity() {
    }

    public QuerySessionEntity(String workspaceId, String connectionId, String ownerUserId, String title) {
        this.id = UUID.randomUUID().toString();
        this.workspaceId = workspaceId;
        this.connectionId = connectionId;
        this.ownerUserId = ownerUserId;
        this.title = title;
        this.status = "ACTIVE";
    }

    @PrePersist
    void onCreate() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public void touch() {
        this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public void rename(String newTitle) {
        this.title = newTitle;
        this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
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

    public String getOwnerUserId() {
        return ownerUserId;
    }

    public String getTitle() {
        return title;
    }

    public String getStatus() {
        return status;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
