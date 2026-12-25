package com.querymind.audit;

import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Locale;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes unified, strictly tenant-scoped audit events including SQL approvals, executions,
 * BYOK key lifecycle events, and workspace/connection activity.
 */
@RestController
@RequestMapping("/api/v1/audit-events")
public class AuditController {

    private final AuditEventRepository auditEventRepository;

    public AuditController(AuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<AuditEventDto>>> listEvents(
            Authentication authentication,
            @RequestParam(required = false) String workspaceId,
            @RequestParam(required = false) String outcome,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        List<AuditEventEntity> entities = StringUtils.hasText(workspaceId)
                ? auditEventRepository.findTop200ByWorkspaceIdAndActorUserIdOrderByCreatedAtDesc(
                        workspaceId.trim(), ctx.userId()
                )
                : auditEventRepository.findTop200ByActorUserIdOrderByCreatedAtDesc(ctx.userId());

        String normalizedOutcome = StringUtils.hasText(outcome)
                ? outcome.trim().toUpperCase(Locale.ROOT)
                : null;

        List<AuditEventDto> result = entities.stream()
                .filter(e -> normalizedOutcome == null || "ALL".equals(normalizedOutcome)
                        || normalizedOutcome.equalsIgnoreCase(e.getOutcome()))
                .map(AuditEventDto::from)
                .toList();

        return ResponseEntity.ok(ApiResponse.ok(result, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
