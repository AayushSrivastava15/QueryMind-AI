package com.querymind.query;

import com.querymind.governance.SqlGovernanceResult;
import java.time.OffsetDateTime;
import java.util.List;

public record GeneratedQueryDto(
        String id,
        String sessionId,
        String connectionId,
        String promptText,
        String sanitizedErrorContext,
        boolean needsClarification,
        List<String> clarificationQuestions,
        String candidateSql,
        String explanation,
        SqlGovernanceResult governance,
        OffsetDateTime createdAt
) {
    public GeneratedQueryDto {
        clarificationQuestions = clarificationQuestions == null ? List.of() : List.copyOf(clarificationQuestions);
    }
}
