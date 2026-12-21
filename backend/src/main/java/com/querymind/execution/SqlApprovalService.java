package com.querymind.execution;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.connection.ConnectionService;
import com.querymind.connection.DatabaseConnectionEntity;
import com.querymind.governance.SqlGovernanceResult;
import com.querymind.governance.SqlGovernanceService;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.SchemaIntelligenceService;
import com.querymind.workspace.WorkspaceAccessDeniedException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages immutable human-in-the-loop SQL approvals with atomic CAS claiming (Component 13).
 */
@Service
public class SqlApprovalService {

    private final ConnectionService connectionService;
    private final SchemaIntelligenceService schemaService;
    private final SqlGovernanceService governanceService;
    private final SqlApprovalRepository approvalRepository;
    private final AuditService auditService;
    private final AppProperties appProperties;

    public SqlApprovalService(
            ConnectionService connectionService,
            SchemaIntelligenceService schemaService,
            SqlGovernanceService governanceService,
            SqlApprovalRepository approvalRepository,
            AuditService auditService,
            AppProperties appProperties
    ) {
        this.connectionService = connectionService;
        this.schemaService = schemaService;
        this.governanceService = governanceService;
        this.approvalRepository = approvalRepository;
        this.auditService = auditService;
        this.appProperties = appProperties;
    }

    @Transactional
    public ApprovalDto createChallenge(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            CreateApprovalRequest request
    ) {
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);

        SchemaGraph graph = null;
        try {
            graph = schemaService.getSchema(ctx, workspaceId, connectionId);
        } catch (RuntimeException ignored) {
            // AST policy enforcement remains strict and deterministic without live schema cache
        }

        SqlGovernanceResult gov = governanceService.evaluate(request.sql(), conn.getEngine(), graph);
        if (!gov.valid()) {
            auditService.recordEvent(
                    workspaceId,
                    connectionId,
                    ctx.userId(),
                    "SQL_APPROVAL_BLOCKED_BY_POLICY",
                    "DENIED",
                    conn.getEngine().name(),
                    conn.getLabel(),
                    "{\"violationCode\":\"" + gov.violationCode() + "\"}"
            );
            throw new ApprovalConflictException("Cannot create approval for policy-denied SQL: " + gov.summary());
        }

        String canonicalSql = gov.canonicalSql();
        String sqlSha = sha256Hex(canonicalSql);
        OffsetDateTime expiresAt = OffsetDateTime.now(ZoneOffset.UTC)
                .plusSeconds(appProperties.execution().approvalTtlSeconds());

        SqlApprovalEntity saved = approvalRepository.save(new SqlApprovalEntity(
                workspaceId,
                connectionId,
                ctx.userId(),
                request.generatedQueryId(),
                canonicalSql,
                sqlSha,
                gov.astHash(),
                gov.operationType().name(),
                gov.decision().name(),
                conn.getConfigVersion(),
                conn.getTargetFingerprint(),
                expiresAt
        ));

        auditService.recordEvent(
                workspaceId,
                connectionId,
                ctx.userId(),
                "SQL_APPROVAL_CREATED",
                "SUCCEEDED",
                conn.getEngine().name(),
                conn.getLabel(),
                "{\"operationType\":\"" + gov.operationType().name() + "\"}"
        );
        return ApprovalDto.from(saved);
    }

    @Transactional
    public ApprovalDto getApproval(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String approvalId
    ) {
        connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        SqlApprovalEntity entity = requireScopedApproval(ctx, workspaceId, connectionId, approvalId);
        return ApprovalDto.from(entity);
    }

    @Transactional
    public ApprovalDto submitDecision(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String approvalId,
            ApprovalDecisionRequest request
    ) {
        DatabaseConnectionEntity conn = connectionService.requireWorkspaceConnection(ctx, workspaceId, connectionId);
        SqlApprovalEntity entity = requireScopedApproval(ctx, workspaceId, connectionId, approvalId);

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        if (!entity.getExpiresAt().isAfter(now)) {
            entity.setStatus(ApprovalStatus.EXPIRED);
            approvalRepository.save(entity);
            throw new ApprovalExpiredException("SQL approval challenge has expired.");
        }
        if (entity.getStatus() != ApprovalStatus.PENDING_APPROVAL) {
            throw new ApprovalConflictException("Approval challenge is no longer pending (status=" + entity.getStatus() + ").");
        }
        if (entity.getConnectionConfigVersion() != conn.getConfigVersion()
                || !entity.getTargetFingerprint().equals(conn.getTargetFingerprint())) {
            entity.setStatus(ApprovalStatus.INVALIDATED);
            approvalRepository.save(entity);
            throw new ApprovalConflictException("Connection configuration changed since preview; approval was invalidated.");
        }

        boolean approve = "APPROVE".equalsIgnoreCase(request.decision());
        entity.setStatus(approve ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED);
        entity.setDecidedAt(now);
        SqlApprovalEntity saved = approvalRepository.save(entity);

        auditService.recordEvent(
                workspaceId,
                connectionId,
                ctx.userId(),
                approve ? "SQL_APPROVAL_GRANTED" : "SQL_APPROVAL_REJECTED",
                approve ? "SUCCEEDED" : "DENIED",
                conn.getEngine().name(),
                conn.getLabel(),
                "{\"operationType\":\"" + entity.getOperationType() + "\"}"
        );
        return ApprovalDto.from(saved);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public SqlApprovalEntity atomicClaimForExecution(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String approvalId,
            String idempotencyKey
    ) {
        SqlApprovalEntity existing = requireScopedApproval(ctx, workspaceId, connectionId, approvalId);
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        if (!existing.getExpiresAt().isAfter(now)) {
            existing.setStatus(ApprovalStatus.EXPIRED);
            approvalRepository.save(existing);
            throw new ApprovalExpiredException("SQL approval has expired and cannot be executed.");
        }

        int updated = approvalRepository.atomicClaimForExecution(
                approvalId,
                workspaceId,
                connectionId,
                ctx.userId(),
                idempotencyKey.trim(),
                ApprovalStatus.APPROVED,
                ApprovalStatus.EXECUTING,
                now
        );
        if (updated != 1) {
            throw new ApprovalConflictException(
                    "SQL approval cannot be claimed for execution (already consumed, executing, rejected, or invalidated)."
            );
        }

        return approvalRepository.findByIdAndWorkspaceIdAndConnectionId(approvalId, workspaceId, connectionId)
                .orElseThrow(() -> new ApprovalNotFoundException("SQL approval not found after claim."));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markTerminalStatus(String approvalId, ApprovalStatus terminalStatus) {
        approvalRepository.findById(approvalId).ifPresent(entity -> {
            entity.setStatus(terminalStatus);
            approvalRepository.save(entity);
        });
    }

    @Transactional
    public void invalidateOpenForConnection(String connectionId) {
        approvalRepository.invalidateOpenForConnection(
                connectionId,
                ApprovalStatus.PENDING_APPROVAL,
                ApprovalStatus.APPROVED,
                ApprovalStatus.INVALIDATED,
                OffsetDateTime.now(ZoneOffset.UTC)
        );
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private SqlApprovalEntity requireScopedApproval(
            SecurityContext ctx,
            String workspaceId,
            String connectionId,
            String approvalId
    ) {
        SqlApprovalEntity entity = approvalRepository
                .findByIdAndWorkspaceIdAndConnectionId(approvalId, workspaceId, connectionId)
                .orElseThrow(() -> new ApprovalNotFoundException("SQL approval was not found for this connection."));
        if (!entity.getOwnerUserId().equals(ctx.userId())) {
            throw new WorkspaceAccessDeniedException("You do not own this SQL approval.");
        }
        return entity;
    }
}
