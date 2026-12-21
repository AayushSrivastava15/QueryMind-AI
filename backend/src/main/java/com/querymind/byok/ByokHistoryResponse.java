package com.querymind.byok;

import java.util.List;

public record ByokHistoryResponse(
        ByokCredentialDto credential,
        long successCount,
        long failedCount,
        List<ByokUsageEventDto> events
) {
}
