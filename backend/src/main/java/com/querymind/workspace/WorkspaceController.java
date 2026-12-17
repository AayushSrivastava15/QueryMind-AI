package com.querymind.workspace;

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
 * Exposes tenant-isolated workspace CRUD endpoints (Component 3 / Component 4).
 */
@RestController
@RequestMapping("/api/v1/workspaces")
public class WorkspaceController {

    private final WorkspaceService workspaceService;

    public WorkspaceController(WorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<WorkspaceDto>>> listWorkspaces(
            Authentication authentication,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        List<WorkspaceDto> workspaces = workspaceService.listWorkspaces(ctx);
        return ResponseEntity.ok(ApiResponse.ok(workspaces, resolveTraceId(request)));
    }

    @GetMapping("/{workspaceId}")
    public ResponseEntity<ApiResponse<WorkspaceDto>> getWorkspace(
            Authentication authentication,
            @PathVariable String workspaceId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        WorkspaceDto workspace = workspaceService.getWorkspace(ctx, workspaceId);
        return ResponseEntity.ok(ApiResponse.ok(workspace, resolveTraceId(request)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<WorkspaceDto>> createWorkspace(
            Authentication authentication,
            @Valid @RequestBody CreateWorkspaceRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        WorkspaceDto created = workspaceService.createWorkspace(ctx, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, resolveTraceId(request)));
    }

    @PutMapping("/{workspaceId}")
    public ResponseEntity<ApiResponse<WorkspaceDto>> updateWorkspace(
            Authentication authentication,
            @PathVariable String workspaceId,
            @Valid @RequestBody UpdateWorkspaceRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        WorkspaceDto updated = workspaceService.updateWorkspace(ctx, workspaceId, body);
        return ResponseEntity.ok(ApiResponse.ok(updated, resolveTraceId(request)));
    }

    @DeleteMapping("/{workspaceId}")
    public ResponseEntity<ApiResponse<Void>> deleteWorkspace(
            Authentication authentication,
            @PathVariable String workspaceId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        workspaceService.deleteWorkspace(ctx, workspaceId);
        return ResponseEntity.ok(ApiResponse.ok(null, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
