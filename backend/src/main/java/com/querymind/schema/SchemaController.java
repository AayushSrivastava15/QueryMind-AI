package com.querymind.schema;

import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes workspace- and connection-scoped schema discovery and refresh endpoints (C3 / C6).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/connections/{connectionId}/schema")
public class SchemaController {

    private final SchemaIntelligenceService schemaService;

    public SchemaController(SchemaIntelligenceService schemaService) {
        this.schemaService = schemaService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<SchemaGraph>> getSchema(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        SchemaGraph graph = schemaService.getSchema(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(graph, resolveTraceId(request)));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<SchemaGraph>> refreshSchema(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        SchemaGraph graph = schemaService.refreshSchema(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(graph, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
