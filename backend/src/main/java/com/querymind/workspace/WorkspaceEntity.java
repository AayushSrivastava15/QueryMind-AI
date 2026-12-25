package com.querymind.workspace;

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
 * Tenant-scoped workspace grouping connections, sessions, and policies (SRS NFR-01).
 */
@Entity
@Table(name = "workspaces")
public class WorkspaceEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "owner_user_id", length = 36, nullable = false, updatable = false)
    private String ownerUserId;

    @Column(name = "name", length = 120, nullable = false)
    private String name;

    @Column(name = "ai_mode_preference", length = 30, nullable = false)
    private String aiModePreference;

    @Column(name = "environment", length = 20, nullable = false)
    private String environment;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected WorkspaceEntity() {
    }

    public WorkspaceEntity(String ownerUserId, String name, String aiModePreference) {
        this(ownerUserId, name, aiModePreference, "Development");
    }

    public WorkspaceEntity(String ownerUserId, String name, String aiModePreference, String environment) {
        this.id = UUID.randomUUID().toString();
        this.ownerUserId = ownerUserId;
        this.name = name;
        this.aiModePreference = aiModePreference;
        this.environment = environment == null || environment.isBlank() ? "Development" : environment;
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

    public String getId() {
        return id;
    }

    public String getOwnerUserId() {
        return ownerUserId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getAiModePreference() {
        return aiModePreference;
    }

    public void setAiModePreference(String aiModePreference) {
        this.aiModePreference = aiModePreference;
    }

    public String getEnvironment() {
        return environment;
    }

    public void setEnvironment(String environment) {
        this.environment = environment;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
