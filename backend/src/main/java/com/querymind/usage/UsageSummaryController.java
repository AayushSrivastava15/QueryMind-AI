package com.querymind.usage;

import com.querymind.auth.SecurityContext;
import com.querymind.byok.ByokCredentialEntity;
import com.querymind.byok.ByokCredentialRepository;
import com.querymind.byok.ByokUsageEventRepository;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.AppProperties;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import com.querymind.query.GeneratedQueryRepository;
import com.querymind.workspace.WorkspaceEntity;
import com.querymind.workspace.WorkspaceRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/usage")
public class UsageSummaryController {

    private final AppProperties appProperties;
    private final WorkspaceRepository workspaceRepository;
    private final ByokCredentialRepository byokCredentialRepository;
    private final ByokUsageEventRepository byokUsageEventRepository;
    private final GeneratedQueryRepository generatedQueryRepository;

    public UsageSummaryController(
            AppProperties appProperties,
            WorkspaceRepository workspaceRepository,
            ByokCredentialRepository byokCredentialRepository,
            ByokUsageEventRepository byokUsageEventRepository,
            GeneratedQueryRepository generatedQueryRepository
    ) {
        this.appProperties = appProperties;
        this.workspaceRepository = workspaceRepository;
        this.byokCredentialRepository = byokCredentialRepository;
        this.byokUsageEventRepository = byokUsageEventRepository;
        this.generatedQueryRepository = generatedQueryRepository;
    }

    @GetMapping("/summary")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<UsageSummaryDto>> summary(
            Authentication authentication,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        String userId = ctx.userId();

        boolean managedApiConfigured = StringUtils.hasText(appProperties.ai().apiKey())
                && StringUtils.hasText(appProperties.ai().defaultModel());
        int managedTrialLimit = appProperties.ai().managedTrialCredits();

        long totalGenerated = generatedQueryRepository.countByOwnerUserId(userId);
        long byokSucceeded = byokUsageEventRepository.countByActorUserIdAndEventTypeAndOutcome(
                userId, "INFERENCE_CALL", "SUCCEEDED"
        );
        long managedUsed = Math.max(0L, totalGenerated - byokSucceeded);
        long managedRemaining = Math.max(0L, managedTrialLimit - managedUsed);

        List<ByokCredentialEntity> credentials = byokCredentialRepository.findAllByOwnerUserId(userId);
        long byokTotalCalls = credentials.stream().mapToLong(ByokCredentialEntity::getUsageCount).sum();
        int activeByokKeys = (int) credentials.stream()
                .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus()))
                .count();

        List<WorkspaceEntity> workspaces = workspaceRepository.findAllByOwnerUserIdOrderByCreatedAtAsc(userId);
        int managedWorkspaces = (int) workspaces.stream()
                .filter(w -> "QUERYMIND_API".equalsIgnoreCase(w.getAiModePreference()))
                .count();
        int byokWorkspaces = (int) workspaces.stream()
                .filter(w -> "BYOK".equalsIgnoreCase(w.getAiModePreference()))
                .count();

        UsageSummaryDto dto = new UsageSummaryDto(
                managedApiConfigured,
                managedTrialLimit,
                managedUsed,
                managedRemaining,
                byokTotalCalls,
                activeByokKeys,
                managedWorkspaces,
                byokWorkspaces
        );
        return ResponseEntity.ok(ApiResponse.ok(dto, resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
