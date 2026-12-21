package com.querymind.execution;

import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes human-in-the-loop SQL approval challenge, decision, and controlled execution endpoints (C13/C14).
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/connections/{connectionId}/approvals")
public class ExecutionController {

    private final SqlApprovalService approvalService;
    private final SqlExecutionService executionService;

    public ExecutionController(
            SqlApprovalService approvalService,
            SqlExecutionService executionService
    ) {
        this.approvalService = approvalService;
        this.executionService = executionService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ApprovalDto>> createApprovalChallenge(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @Valid @RequestBody CreateApprovalRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ApprovalDto created = approvalService.createChallenge(ctx, workspaceId, connectionId, body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, resolveTraceId(request)));
    }

    @GetMapping("/{approvalId}")
    public ResponseEntity<ApiResponse<ApprovalDto>> getApproval(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String approvalId,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ApprovalDto dto = approvalService.getApproval(ctx, workspaceId, connectionId, approvalId);
        return ResponseEntity.ok(ApiResponse.ok(dto, resolveTraceId(request)));
    }

    @PostMapping("/{approvalId}/decision")
    public ResponseEntity<ApiResponse<ApprovalDto>> submitDecision(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String approvalId,
            @Valid @RequestBody ApprovalDecisionRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ApprovalDto updated = approvalService.submitDecision(ctx, workspaceId, connectionId, approvalId, body);
        return ResponseEntity.ok(ApiResponse.ok(updated, resolveTraceId(request)));
    }

    @PostMapping("/{approvalId}/execute")
    public ResponseEntity<ApiResponse<ExecutionResponse>> executeApproved(
            Authentication authentication,
            @PathVariable String workspaceId,
            @PathVariable String connectionId,
            @PathVariable String approvalId,
            @Valid @RequestBody ExecuteApprovalRequest body,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        ExecutionResponse result = executionService.executeApproved(ctx, workspaceId, connectionId, approvalId, body);
        return ResponseEntity.ok(ApiResponse.ok(result, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
