package com.querymind.results;

import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Locale;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves owner-scoped paginated query results and formula-injection-safe CSV/JSON exports (C17).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/results/{executionId}")
public class ResultsController {

    private final ResultBufferService resultBufferService;

    public ResultsController(ResultBufferService resultBufferService) {
        this.resultBufferService = resultBufferService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PagedResultResponse>> getPage(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String executionId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int pageSize,
            @RequestParam(required = false) String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir,
            @RequestParam(required = false) String filter,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        PagedResultResponse response = resultBufferService.getPage(
                ctx, workspaceId, executionId, page, pageSize, sortBy, sortDir, filter
        );
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        String traceId = attr != null ? attr.toString() : "unknown";
        return ResponseEntity.ok(ApiResponse.ok(response, traceId));
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> export(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String executionId,
            @RequestParam(defaultValue = "csv") String format
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        String safeFormat = format.trim().toLowerCase(Locale.ROOT);
        String safeId = executionId.replaceAll("[^A-Za-z0-9_-]", "");

        if ("json".equals(safeFormat)) {
            byte[] json = resultBufferService.exportJson(ctx, workspaceId, executionId);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"querymind-" + safeId + ".json\"")
                    .header("X-Content-Type-Options", "nosniff")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(json);
        }

        byte[] csv = resultBufferService.exportCsv(ctx, workspaceId, executionId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"querymind-" + safeId + ".csv\"")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }
}
