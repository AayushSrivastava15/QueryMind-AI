package com.querymind.connection;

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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes workspace-scoped Oracle and PostgreSQL connection management endpoints (C3 / C5).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/connections")
public class ConnectionController {

    private final ConnectionService connectionService;

    public ConnectionController(ConnectionService connectionService) {
        this.connectionService = connectionService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ConnectionDto>>> listConnections(
            Authentication authentication,
            @PathVariable String workspaceId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        List<ConnectionDto> connections = connectionService.listConnections(ctx, workspaceId);
        return ResponseEntity.ok(ApiResponse.ok(connections, resolveTraceId(request)));
    }

    @GetMapping("/{connectionId}")
    public ResponseEntity<ApiResponse<ConnectionDto>> getConnection(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ConnectionDto dto = connectionService.getConnection(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(dto, resolveTraceId(request)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ConnectionDto>> createConnection(
            Authentication authentication,
            @PathVariable String workspaceId,
            @Valid @RequestBody CreateConnectionRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ConnectionDto created = connectionService.createConnection(ctx, workspaceId, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, resolveTraceId(request)));
    }

    @PutMapping("/{connectionId}")
    public ResponseEntity<ApiResponse<ConnectionDto>> updateConnection(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody UpdateConnectionRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ConnectionDto updated = connectionService.updateConnection(ctx, workspaceId, connectionId, body);
        return ResponseEntity.ok(ApiResponse.ok(updated, resolveTraceId(request)));
    }

    @DeleteMapping("/{connectionId}")
    public ResponseEntity<ApiResponse<Void>> deleteConnection(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        connectionService.deleteConnection(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(null, resolveTraceId(request)));
    }

    @PostMapping("/test")
    public ResponseEntity<ApiResponse<ConnectionProbeResult>> testAdHocConnection(
            Authentication authentication,
            @PathVariable String workspaceId,
            @Valid @RequestBody CreateConnectionRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ConnectionProbeResult result = connectionService.testAdHocConnection(ctx, workspaceId, body);
        return ResponseEntity.ok(ApiResponse.ok(result, resolveTraceId(request)));
    }

    @PostMapping("/{connectionId}/test")
    public ResponseEntity<ApiResponse<ConnectionProbeResult>> testSavedConnection(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ConnectionProbeResult result = connectionService.testSavedConnection(ctx, workspaceId, connectionId);
        return ResponseEntity.ok(ApiResponse.ok(result, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
