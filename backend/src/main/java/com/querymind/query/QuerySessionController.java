package com.querymind.query;

import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes single-connection NL-to-SQL session and candidate generation endpoints (C3 / C10).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/connections/{connectionId}")
public class QuerySessionController {

    private final QueryGenerationService queryService;

    public QuerySessionController(QueryGenerationService queryService) {
        this.queryService = queryService;
    }

    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<QuerySessionDto>>> listSessions(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        List<QuerySessionDto> sessions = queryService.listSessions(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(sessions, resolveTraceId(request)));
    }

    @PostMapping("/sessions")
    public ResponseEntity<ApiResponse<QuerySessionDto>> createSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody(required = false) CreateQuerySessionRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        QuerySessionDto created = queryService.createSession(ctx, workspaceId, connectionId, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, resolveTraceId(request)));
    }

    @GetMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<QuerySessionDto>> getSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        QuerySessionDto session = queryService.getSession(ctx, workspaceId, connectionId, sessionId);
        return ResponseEntity.ok(ApiResponse.ok(session, resolveTraceId(request)));
    }

    @PatchMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<QuerySessionDto>> renameSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            @Valid @RequestBody CreateQuerySessionRequest body,
            HttpServletRequest request
    ) {
        String title = body != null ? body.title() : null;
        if (title == null || title.isBlank()) {
            return ResponseEntity.badRequest().body(ApiResponse.error(
                    new com.querymind.common.api.ApiError("VALIDATION_ERROR", "Chat title must not be empty."),
                    resolveTraceId(request)
            ));
        }
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        QuerySessionDto updated = queryService.renameSession(ctx, workspaceId, connectionId, sessionId, title);
        return ResponseEntity.ok(ApiResponse.ok(updated, resolveTraceId(request)));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<Void>> deleteSession(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        queryService.deleteSession(ctx, workspaceId, connectionId, sessionId);
        return ResponseEntity.ok(ApiResponse.ok(null, resolveTraceId(request)));
    }

    @PostMapping("/sessions/{sessionId}/queries")
    public ResponseEntity<ApiResponse<GeneratedQueryDto>> generateSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String sessionId,
            @Valid @RequestBody GenerateSqlRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        GeneratedQueryDto generated = queryService.generateSql(ctx, workspaceId, connectionId, sessionId, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(generated, resolveTraceId(request)));
    }

    @PostMapping("/incognito/queries")
    public ResponseEntity<ApiResponse<GeneratedQueryDto>> generateIncognitoSql(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody GenerateSqlRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        GeneratedQueryDto generated = queryService.generateIncognitoSql(ctx, workspaceId, connectionId, body);
        return ResponseEntity.ok(ApiResponse.ok(generated, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
