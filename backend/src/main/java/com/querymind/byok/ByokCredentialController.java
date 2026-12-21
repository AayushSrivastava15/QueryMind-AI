package com.querymind.byok;

import com.querymind.auth.SecurityContext;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for workspace-scoped encrypted BYOK API key management and usage transparency.
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/byok-keys")
public class ByokCredentialController {

    private final ByokCredentialService byokService;

    public ByokCredentialController(ByokCredentialService byokService) {
        this.byokService = byokService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ByokCredentialDto>>> listKeys(
            @AuthenticationPrincipal SecurityContext ctx,
            @PathVariable String workspaceId,
            HttpServletRequest request
    ) {
        List<ByokCredentialDto> keys = byokService.listCredentials(ctx, workspaceId);
        return ResponseEntity.ok(ApiResponse.ok(keys, traceId(request)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ByokCredentialDto>> createKey(
            @AuthenticationPrincipal SecurityContext ctx,
            @PathVariable String workspaceId,
            @Valid @RequestBody CreateByokCredentialRequest body,
            HttpServletRequest request
    ) {
        ByokCredentialDto created = byokService.createCredential(ctx, workspaceId, body);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created, traceId(request)));
    }

    @PostMapping("/{credentialId}/activate")
    public ResponseEntity<ApiResponse<ByokCredentialDto>> activateKey(
            @AuthenticationPrincipal SecurityContext ctx,
            @PathVariable String workspaceId,
            @PathVariable String credentialId,
            HttpServletRequest request
    ) {
        ByokCredentialDto updated = byokService.activateCredential(ctx, workspaceId, credentialId);
        return ResponseEntity.ok(ApiResponse.ok(updated, traceId(request)));
    }

    @PostMapping("/{credentialId}/rotate")
    public ResponseEntity<ApiResponse<ByokCredentialDto>> rotateKey(
            @AuthenticationPrincipal SecurityContext ctx,
            @PathVariable String workspaceId,
            @PathVariable String credentialId,
            @Valid @RequestBody RotateByokCredentialRequest body,
            HttpServletRequest request
    ) {
        ByokCredentialDto updated = byokService.rotateCredential(ctx, workspaceId, credentialId, body);
        return ResponseEntity.ok(ApiResponse.ok(updated, traceId(request)));
    }

    @DeleteMapping("/{credentialId}")
    public ResponseEntity<ApiResponse<ByokCredentialDto>> revokeKey(
            @AuthenticationPrincipal SecurityContext ctx,
            @PathVariable String workspaceId,
            @PathVariable String credentialId,
            HttpServletRequest request
    ) {
        ByokCredentialDto revoked = byokService.revokeCredential(ctx, workspaceId, credentialId);
        return ResponseEntity.ok(ApiResponse.ok(revoked, traceId(request)));
    }

    @GetMapping("/{credentialId}/history")
    public ResponseEntity<ApiResponse<ByokHistoryResponse>> getKeyHistory(
            @AuthenticationPrincipal SecurityContext ctx,
            @PathVariable String workspaceId,
            @PathVariable String credentialId,
            HttpServletRequest request
    ) {
        ByokHistoryResponse history = byokService.getCredentialHistory(ctx, workspaceId, credentialId);
        return ResponseEntity.ok(ApiResponse.ok(history, traceId(request)));
    }

    private String traceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
