package com.querymind.execution;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Immutable SQL approval challenge bound to exact SQL, AST hash, connection configVersion,
 * target fingerprint, user, and workspace (Component 13, ADR-003).
 */
@Entity
@Table(name = "sql_approvals")
public class SqlApprovalEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "workspace_id", length = 36, nullable = false, updatable = false)
    private String workspaceId;

    @Column(name = "connection_id", length = 36, nullable = false, updatable = false)
    private String connectionId;

    @Column(name = "owner_user_id", length = 36, nullable = false, updatable = false)
    private String ownerUserId;

    @Column(name = "generated_query_id", length = 36, updatable = false)
    private String generatedQueryId;

    @Lob
    @Column(name = "sql_text", nullable = false, updatable = false)
    private String sqlText;

    @Column(name = "sql_sha256", length = 64, nullable = false, updatable = false)
    private String sqlSha256;

    @Column(name = "ast_hash", length = 64, nullable = false, updatable = false)
    private String astHash;

    @Column(name = "operation_type", length = 30, nullable = false, updatable = false)
    private String operationType;

    @Column(name = "policy_decision", length = 30, nullable = false, updatable = false)
    private String policyDecision;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "connection_config_version", nullable = false, updatable = false)
    private long connectionConfigVersion;

    @Column(name = "target_fingerprint", length = 128, nullable = false, updatable = false)
    private String targetFingerprint;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 30, nullable = false)
    private ApprovalStatus status;

    @Column(name = "idempotency_key", length = 128)
    private String idempotencyKey;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private OffsetDateTime expiresAt;

    @Column(name = "decided_at")
    private OffsetDateTime decidedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected SqlApprovalEntity() {
    }

    public SqlApprovalEntity(
            String workspaceId,
            String connectionId,
            String ownerUserId,
            String generatedQueryId,
            String sqlText,
            String sqlSha256,
            String astHash,
            String operationType,
            String policyDecision,
            long connectionConfigVersion,
            String targetFingerprint,
            OffsetDateTime expiresAt
    ) {
        this.id = UUID.randomUUID().toString();
        this.workspaceId = workspaceId;
        this.connectionId = connectionId;
        this.ownerUserId = ownerUserId;
        this.generatedQueryId = generatedQueryId;
        this.sqlText = sqlText;
        this.sqlSha256 = sqlSha256;
        this.astHash = astHash;
        this.operationType = operationType;
        this.policyDecision = policyDecision;
        this.connectionConfigVersion = connectionConfigVersion;
        this.targetFingerprint = targetFingerprint;
        this.status = ApprovalStatus.PENDING_APPROVAL;
        this.expiresAt = expiresAt;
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

    public void setStatus(ApprovalStatus status) {
        this.status = status;
    }

    public void setDecidedAt(OffsetDateTime decidedAt) {
        this.decidedAt = decidedAt;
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

    public String getGeneratedQueryId() {
        return generatedQueryId;
    }

    public String getSqlText() {
        return sqlText;
    }

    public String getSqlSha256() {
        return sqlSha256;
    }

    public String getAstHash() {
        return astHash;
    }

    public String getOperationType() {
        return operationType;
    }

    public String getPolicyDecision() {
        return policyDecision;
    }

    public long getConnectionConfigVersion() {
        return connectionConfigVersion;
    }

    public String getTargetFingerprint() {
        return targetFingerprint;
    }

    public ApprovalStatus getStatus() {
        return status;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public OffsetDateTime getExpiresAt() {
        return expiresAt;
    }

    public OffsetDateTime getDecidedAt() {
        return decidedAt;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
