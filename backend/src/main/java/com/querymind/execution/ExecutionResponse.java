package com.querymind.execution;

import com.querymind.results.PagedResultResponse;
import java.time.OffsetDateTime;

public record ExecutionResponse(
        String executionId,
        String approvalId,
        String operationType,
        ExecutionOutcome outcome,
        long rowCount,
        boolean truncated,
        long durationMs,
        String sanitizedError,
        PagedResultResponse initialPage,
        OffsetDateTime createdAt
) {
}
