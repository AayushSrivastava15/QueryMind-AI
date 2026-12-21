package com.querymind.query;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Persisted NL-to-SQL turn including untrusted AI output and deterministic C11/C12 governance verdict.
 */
@Entity
@Table(name = "generated_queries")
public class GeneratedQueryEntity {

    @Id
    @Column(name = "id", length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "session_id", length = 36, nullable = false, updatable = false)
    private String sessionId;

    @Column(name = "workspace_id", length = 36, nullable = false, updatable = false)
    private String workspaceId;

    @Column(name = "connection_id", length = 36, nullable = false, updatable = false)
    private String connectionId;

    @Column(name = "owner_user_id", length = 36, nullable = false, updatable = false)
    private String ownerUserId;

    @Lob
    @Column(name = "prompt_text", nullable = false)
    private String promptText;

    @Column(name = "sanitized_error_context", length = 500)
    private String sanitizedErrorContext;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "needs_clarification", nullable = false)
    private int needsClarification;

    @Lob
    @Column(name = "clarification_questions_json")
    private String clarificationQuestionsJson;

    @Lob
    @Column(name = "candidate_sql")
    private String candidateSql;

    @Lob
    @Column(name = "explanation")
    private String explanation;

    @Column(name = "operation_type", length = 30)
    private String operationType;

    @Column(name = "policy_decision", length = 30)
    private String policyDecision;

    @Lob
    @Column(name = "policy_warnings_json")
    private String policyWarningsJson;

    @Lob
    @Column(name = "referenced_tables_json")
    private String referencedTablesJson;

    @Column(name = "ast_hash", length = 64)
    private String astHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected GeneratedQueryEntity() {
    }

    public GeneratedQueryEntity(
            String sessionId,
            String workspaceId,
            String connectionId,
            String ownerUserId,
            String promptText,
            String sanitizedErrorContext,
            boolean needsClarification,
            String clarificationQuestionsJson,
            String candidateSql,
            String explanation,
            String operationType,
            String policyDecision,
            String policyWarningsJson,
            String referencedTablesJson,
            String astHash
    ) {
        this.id = UUID.randomUUID().toString();
        this.sessionId = sessionId;
        this.workspaceId = workspaceId;
        this.connectionId = connectionId;
        this.ownerUserId = ownerUserId;
        this.promptText = promptText;
        this.sanitizedErrorContext = sanitizedErrorContext;
        this.needsClarification = needsClarification ? 1 : 0;
        this.clarificationQuestionsJson = clarificationQuestionsJson;
        this.candidateSql = candidateSql;
        this.explanation = explanation;
        this.operationType = operationType;
        this.policyDecision = policyDecision;
        this.policyWarningsJson = policyWarningsJson;
        this.referencedTablesJson = referencedTablesJson;
        this.astHash = astHash;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public String getId() {
        return id;
    }

    public String getSessionId() {
        return sessionId;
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

    public String getPromptText() {
        return promptText;
    }

    public String getSanitizedErrorContext() {
        return sanitizedErrorContext;
    }

    public boolean isNeedsClarification() {
        return needsClarification == 1;
    }

    public String getClarificationQuestionsJson() {
        return clarificationQuestionsJson;
    }

    public String getCandidateSql() {
        return candidateSql;
    }

    public String getExplanation() {
        return explanation;
    }

    public String getOperationType() {
        return operationType;
    }

    public String getPolicyDecision() {
        return policyDecision;
    }

    public String getPolicyWarningsJson() {
        return policyWarningsJson;
    }

    public String getReferencedTablesJson() {
        return referencedTablesJson;
    }

    public String getAstHash() {
        return astHash;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}
