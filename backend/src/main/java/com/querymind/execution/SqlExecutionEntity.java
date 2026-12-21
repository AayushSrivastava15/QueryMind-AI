package com.querymind.execution;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Non-sensitive execution metadata record. Never stores confidential result rows.
 */
@Entity
@Table(name = "sql_executions")
public class SqlExecutionEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "approval_id", length = 36, nullable = false, updatable = false)
    private String approvalId;

    @Column(name = "workspace_id", length = 36, nullable = false, updatable = false)
    private String workspaceId;

    @Column(name = "connection_id", length = 36, nullable = false, updatable = false)
    private String connectionId;

    @Column(name = "owner_user_id", length = 36, nullable = false, updatable = false)
    private String ownerUserId;

    @Column(name = "operation_type", length = 30, nullable = false, updatable = false)
    private String operationType;

    @Enumerated(EnumType.STRING)
    @Column(name = "outcome", length = 30, nullable = false, updatable = false)
    private ExecutionOutcome outcome;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "row_count", nullable = false, updatable = false)
    private long rowCount;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "truncated", nullable = false, updatable = false)
    private int truncated;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "duration_ms", nullable = false, updatable = false)
    private long durationMs;

    @Column(name = "sanitized_error", length = 500, updatable = false)
    private String sanitizedError;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected SqlExecutionEntity() {
    }

    public SqlExecutionEntity(
            String id,
            String approvalId,
            String workspaceId,
            String connectionId,
            String ownerUserId,
            String operationType,
            ExecutionOutcome outcome,
            long rowCount,
            boolean truncated,
            long durationMs,
            String sanitizedError
    ) {
        this.id = id != null ? id : UUID.randomUUID().toString();
        this.approvalId = approvalId;
        this.workspaceId = workspaceId;
        this.connectionId = connectionId;
        this.ownerUserId = ownerUserId;
        this.operationType = operationType;
        this.outcome = outcome;
        this.rowCount = rowCount;
        this.truncated = truncated ? 1 : 0;
        this.durationMs = durationMs;
        this.sanitizedError = sanitizedError;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public String getId() {
        return id;
    }

    public String getApprovalId() {
        return approvalId;
    }

    public String getOperationType() {
        return operationType;
    }

    public ExecutionOutcome getOutcome() {
        return outcome;
    }

    public long getRowCount() {
        return rowCount;
    }

    public boolean isTruncated() {
        return truncated == 1;
    }

    public long getDurationMs() {
        return durationMs;
    }

    public String getSanitizedError() {
        return sanitizedError;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}
