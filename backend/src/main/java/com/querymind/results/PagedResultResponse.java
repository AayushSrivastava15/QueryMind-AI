package com.querymind.results;

import java.time.Instant;
import java.util.List;

public record PagedResultResponse(
        String executionId,
        List<ColumnInfo> columns,
        List<List<Object>> rows,
        int page,
        int pageSize,
        int totalBufferedRows,
        int filteredRows,
        boolean truncated,
        Instant expiresAt
) {
}
