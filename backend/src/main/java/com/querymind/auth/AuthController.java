package com.querymind.auth;

import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import com.querymind.workspace.WorkspaceDto;
import com.querymind.workspace.WorkspaceService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes authenticated user identity and workspace bootstrap context.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final WorkspaceService workspaceService;

    public AuthController(WorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> me(
            Authentication authentication,
            HttpServletRequest request
    ) {
        SecurityContext ctx = (SecurityContext) authentication.getPrincipal();
        List<WorkspaceDto> workspaces = workspaceService.listWorkspaces(ctx);
        UserProfileResponse profile = new UserProfileResponse(
                ctx.userId(),
                ctx.email(),
                ctx.displayName(),
                ctx.role().name(),
                workspaces
        );
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        String traceId = attr != null ? attr.toString() : "unknown";
        return ResponseEntity.ok(ApiResponse.ok(profile, traceId));
    }

    public record UserProfileResponse(
            String userId,
            String email,
            String displayName,
            String role,
            List<WorkspaceDto> workspaces
    ) {
    }
}
