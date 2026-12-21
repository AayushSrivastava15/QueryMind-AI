package com.querymind.byok;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.connection.AeadCredentialVault;
import com.querymind.workspace.WorkspaceService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Manages workspace-scoped BYOK API keys encrypted with AES-256-GCM AAD
 * bound to (workspaceId|ownerUserId|credentialId), plus immutable usage audit history.
 */
@Service
public class ByokCredentialService {

    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String EVENT_CREATED = "KEY_CREATED";
    private static final String EVENT_ACTIVATED = "KEY_ACTIVATED";
    private static final String EVENT_ROTATED = "KEY_ROTATED";
    private static final String EVENT_REVOKED = "KEY_REVOKED";
    private static final String EVENT_INFERENCE_USED = "INFERENCE_USED";
    private static final String EVENT_INFERENCE_FAILED = "INFERENCE_FAILED";

    private final WorkspaceService workspaceService;
    private final ByokCredentialRepository credentialRepository;
    private final ByokUsageEventRepository usageEventRepository;
    private final AeadCredentialVault vault;
    private final AuditService auditService;

    public ByokCredentialService(
            WorkspaceService workspaceService,
            ByokCredentialRepository credentialRepository,
            ByokUsageEventRepository usageEventRepository,
            AeadCredentialVault vault,
            AuditService auditService
    ) {
        this.workspaceService = workspaceService;
        this.credentialRepository = credentialRepository;
        this.usageEventRepository = usageEventRepository;
        this.vault = vault;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<ByokCredentialDto> listCredentials(SecurityContext ctx, String workspaceId) {
        workspaceService.getWorkspace(ctx, workspaceId);
        return credentialRepository.findAllByWorkspaceIdOrderByActiveDescCreatedAtDesc(workspaceId)
                .stream()
                .map(ByokCredentialDto::from)
                .toList();
    }

    @Transactional
    public ByokCredentialDto createCredential(
            SecurityContext ctx,
            String workspaceId,
            CreateByokCredentialRequest request
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        String provider = normalizeProvider(request.providerType());
        String normalizedBaseUrl = normalizeBaseUrl(request.baseUrl());
        String rawKey = "LOCAL_OPENAI".equals(provider) && !StringUtils.hasText(request.apiKey())
                ? "local-no-key"
                : request.apiKey().trim();
        String credentialId = UUID.randomUUID().toString();

        boolean makeActive = Boolean.TRUE.equals(request.setAsActive())
                || credentialRepository.countByWorkspaceIdAndStatus(workspaceId, STATUS_ACTIVE) == 0;
        if (makeActive) {
            deactivateAll(workspaceId);
        }

        AeadCredentialVault.EncryptedSecret encrypted = vault.encrypt(
                rawKey,
                workspaceId,
                ctx.userId(),
                credentialId
        );

        ByokCredentialEntity entity = new ByokCredentialEntity(
                credentialId,
                workspaceId,
                ctx.userId(),
                request.label().trim(),
                provider,
                normalizedBaseUrl,
                request.modelName().trim(),
                sha256Hex(rawKey),
                maskApiKey(rawKey),
                encrypted.ciphertextBase64(),
                encrypted.ivBase64(),
                makeActive
        );
        ByokCredentialEntity saved = credentialRepository.save(entity);

        usageEventRepository.save(new ByokUsageEventEntity(
                saved.getId(),
                workspaceId,
                ctx.userId(),
                EVENT_CREATED,
                "SUCCEEDED",
                saved.getModelName(),
                null,
                null,
                null,
                null
        ));
        auditService.recordEvent(
                workspaceId,
                null,
                ctx.userId(),
                "BYOK_KEY_CREATED",
                "SUCCEEDED",
                saved.getProviderType(),
                saved.getLabel(),
                null
        );

        return ByokCredentialDto.from(saved);
    }

    @Transactional
    public ByokCredentialDto activateCredential(
            SecurityContext ctx,
            String workspaceId,
            String credentialId
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        ByokCredentialEntity target = requireWorkspaceCredential(workspaceId, credentialId);
        if (!STATUS_ACTIVE.equals(target.getStatus())) {
            throw new ByokCredentialBadRequestException("Cannot activate a revoked API key.");
        }

        deactivateAll(workspaceId);
        target.setActive(true);
        ByokCredentialEntity saved = credentialRepository.save(target);

        usageEventRepository.save(new ByokUsageEventEntity(
                saved.getId(),
                workspaceId,
                ctx.userId(),
                EVENT_ACTIVATED,
                "SUCCEEDED",
                saved.getModelName(),
                null,
                null,
                null,
                null
        ));
        auditService.recordEvent(
                workspaceId,
                null,
                ctx.userId(),
                "BYOK_KEY_ACTIVATED",
                "SUCCEEDED",
                saved.getProviderType(),
                saved.getLabel(),
                null
        );

        return ByokCredentialDto.from(saved);
    }

    @Transactional
    public ByokCredentialDto rotateCredential(
            SecurityContext ctx,
            String workspaceId,
            String credentialId,
            RotateByokCredentialRequest request
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        ByokCredentialEntity target = requireWorkspaceCredential(workspaceId, credentialId);
        if (!STATUS_ACTIVE.equals(target.getStatus())) {
            throw new ByokCredentialBadRequestException("Cannot rotate a revoked API key.");
        }

        String rawKey = request.apiKey().trim();
        AeadCredentialVault.EncryptedSecret encrypted = vault.encrypt(
                rawKey,
                workspaceId,
                target.getOwnerUserId(),
                target.getId()
        );
        String newModel = StringUtils.hasText(request.modelName()) ? request.modelName().trim() : target.getModelName();
        String newBaseUrl = request.baseUrl() != null ? normalizeBaseUrl(request.baseUrl()) : target.getBaseUrl();

        target.rotateSecret(
                sha256Hex(rawKey),
                maskApiKey(rawKey),
                encrypted.ciphertextBase64(),
                encrypted.ivBase64(),
                newModel,
                newBaseUrl
        );
        ByokCredentialEntity saved = credentialRepository.save(target);

        usageEventRepository.save(new ByokUsageEventEntity(
                saved.getId(),
                workspaceId,
                ctx.userId(),
                EVENT_ROTATED,
                "SUCCEEDED",
                saved.getModelName(),
                null,
                null,
                null,
                null
        ));
        auditService.recordEvent(
                workspaceId,
                null,
                ctx.userId(),
                "BYOK_KEY_ROTATED",
                "SUCCEEDED",
                saved.getProviderType(),
                saved.getLabel(),
                null
        );

        return ByokCredentialDto.from(saved);
    }

    @Transactional
    public ByokCredentialDto revokeCredential(
            SecurityContext ctx,
            String workspaceId,
            String credentialId
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        ByokCredentialEntity target = requireWorkspaceCredential(workspaceId, credentialId);
        if (STATUS_ACTIVE.equals(target.getStatus())) {
            target.revoke();
            credentialRepository.save(target);

            usageEventRepository.save(new ByokUsageEventEntity(
                    target.getId(),
                    workspaceId,
                    ctx.userId(),
                    EVENT_REVOKED,
                    "SUCCEEDED",
                    target.getModelName(),
                    null,
                    null,
                    null,
                    null
            ));
            auditService.recordEvent(
                    workspaceId,
                    null,
                    ctx.userId(),
                    "BYOK_KEY_REVOKED",
                    "SUCCEEDED",
                    target.getProviderType(),
                    target.getLabel(),
                    null
            );
        }
        return ByokCredentialDto.from(target);
    }

    @Transactional(readOnly = true)
    public ByokHistoryResponse getCredentialHistory(
            SecurityContext ctx,
            String workspaceId,
            String credentialId
    ) {
        workspaceService.getWorkspace(ctx, workspaceId);
        ByokCredentialEntity entity = requireWorkspaceCredential(workspaceId, credentialId);
        long successCount = usageEventRepository.countByCredentialIdAndWorkspaceIdAndEventType(
                credentialId, workspaceId, EVENT_INFERENCE_USED
        );
        long failedCount = usageEventRepository.countByCredentialIdAndWorkspaceIdAndEventType(
                credentialId, workspaceId, EVENT_INFERENCE_FAILED
        );
        List<ByokUsageEventDto> events = usageEventRepository
                .findTop50ByCredentialIdAndWorkspaceIdOrderByCreatedAtDesc(credentialId, workspaceId)
                .stream()
                .map(ByokUsageEventDto::from)
                .toList();

        return new ByokHistoryResponse(
                ByokCredentialDto.from(entity),
                successCount,
                failedCount,
                events
        );
    }

    /**
     * Resolves the active encrypted BYOK key for server-side inference only.
     * Returned plaintext must never be logged or sent to API clients.
     */
    @Transactional(readOnly = true)
    public Optional<ResolvedByokSecret> resolveActiveSecret(SecurityContext ctx, String workspaceId) {
        workspaceService.getWorkspace(ctx, workspaceId);
        return credentialRepository
                .findFirstByWorkspaceIdAndStatusAndActive(workspaceId, STATUS_ACTIVE, 1)
                .map(entity -> {
                    String plaintext = vault.decrypt(
                            entity.getEncryptedApiKey(),
                            entity.getEncryptionIv(),
                            entity.getWorkspaceId(),
                            entity.getOwnerUserId(),
                            entity.getId()
                    );
                    return new ResolvedByokSecret(
                            entity.getId(),
                            entity.getProviderType(),
                            entity.getBaseUrl(),
                            entity.getModelName(),
                            plaintext
                    );
                });
    }

    /**
     * Records key usage in an independent transaction so failed AI provider calls
     * are still faithfully recorded in the user's transparency log.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordInferenceUsage(
            String credentialId,
            String workspaceId,
            String actorUserId,
            String modelName,
            String connectionId,
            String sessionId,
            boolean succeeded,
            long latencyMs,
            String sanitizedErrorCode
    ) {
        String outcome = succeeded ? "SUCCEEDED" : "FAILED";
        String eventType = succeeded ? EVENT_INFERENCE_USED : EVENT_INFERENCE_FAILED;

        credentialRepository.findByIdAndWorkspaceId(credentialId, workspaceId).ifPresent(entity -> {
            entity.recordUsage(outcome, succeeded ? null : sanitizedErrorCode);
            credentialRepository.save(entity);
        });

        usageEventRepository.save(new ByokUsageEventEntity(
                credentialId,
                workspaceId,
                actorUserId,
                eventType,
                outcome,
                modelName,
                connectionId,
                sessionId,
                Math.max(0L, latencyMs),
                succeeded ? null : sanitizedErrorCode
        ));
    }

    private void deactivateAll(String workspaceId) {
        List<ByokCredentialEntity> activeKeys = credentialRepository.findAllByWorkspaceIdAndActive(workspaceId, 1);
        for (ByokCredentialEntity key : activeKeys) {
            key.setActive(false);
        }
        if (!activeKeys.isEmpty()) {
            credentialRepository.saveAll(activeKeys);
        }
    }

    private ByokCredentialEntity requireWorkspaceCredential(String workspaceId, String credentialId) {
        return credentialRepository.findByIdAndWorkspaceId(credentialId, workspaceId)
                .orElseThrow(() -> new ByokCredentialNotFoundException("Saved API key was not found in this workspace."));
    }

    private String normalizeProvider(String providerType) {
        String upper = providerType.trim().toUpperCase(Locale.ROOT);
        if (!"GEMINI".equals(upper) && !"OPENAI_COMPATIBLE".equals(upper) && !"LOCAL_OPENAI".equals(upper)) {
            throw new ByokCredentialBadRequestException("Provider type must be GEMINI, OPENAI_COMPATIBLE, or LOCAL_OPENAI.");
        }
        return upper;
    }

    private String normalizeBaseUrl(String baseUrl) {
        if (!StringUtils.hasText(baseUrl)) {
            return null;
        }
        String trimmed = baseUrl.trim();
        if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
            throw new ByokCredentialBadRequestException("Base URL must start with https:// or http://.");
        }
        return trimmed.endsWith("/") ? trimmed.substring(0, trimmed.length() - 1) : trimmed;
    }

    static String maskApiKey(String rawKey) {
        if ("local-no-key".equals(rawKey)) {
            return "local (no key)";
        }
        if (rawKey.length() <= 8) {
            return "****" + rawKey.substring(Math.max(0, rawKey.length() - 2));
        }
        String prefix = rawKey.substring(0, 4);
        String suffix = rawKey.substring(rawKey.length() - 4);
        return prefix + "..." + suffix;
    }

    static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 digest algorithm unavailable.", ex);
        }
    }

    public record ResolvedByokSecret(
            String credentialId,
            String providerType,
            String baseUrl,
            String modelName,
            String plaintextApiKey
    ) {
    }
}
