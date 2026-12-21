package com.querymind.execution;

import java.time.OffsetDateTime;

public record ApprovalDto(
        String id,
        String workspaceId,
        String connectionId,
        String generatedQueryId,
        String sqlText,
        String sqlSha256,
        String astHash,
        String operationType,
        String policyDecision,
        long connectionConfigVersion,
        String targetFingerprint,
        ApprovalStatus status,
        OffsetDateTime expiresAt,
        OffsetDateTime decidedAt,
        OffsetDateTime createdAt
) {
    public static ApprovalDto from(SqlApprovalEntity e) {
        return new ApprovalDto(
                e.getId(),
                e.getWorkspaceId(),
                e.getConnectionId(),
                e.getGeneratedQueryId(),
                e.getSqlText(),
                e.getSqlSha256(),
                e.getAstHash(),
                e.getOperationType(),
                e.getPolicyDecision(),
                e.getConnectionConfigVersion(),
                e.getTargetFingerprint(),
                e.getStatus(),
                e.getExpiresAt(),
                e.getDecidedAt(),
                e.getCreatedAt()
        );
    }
}
