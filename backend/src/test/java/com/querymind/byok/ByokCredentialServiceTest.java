package com.querymind.byok;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.querymind.audit.AuditService;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.connection.AeadCredentialVault;
import com.querymind.user.UserRole;
import com.querymind.workspace.WorkspaceDto;
import com.querymind.workspace.WorkspaceService;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ByokCredentialServiceTest {

    private WorkspaceService workspaceService;
    private ByokCredentialRepository credentialRepository;
    private ByokUsageEventRepository usageEventRepository;
    private AuditService auditService;
    private AeadCredentialVault vault;
    private ByokCredentialService service;
    private SecurityContext ctx;

    @BeforeEach
    void setUp() {
        workspaceService = mock(WorkspaceService.class);
        credentialRepository = mock(ByokCredentialRepository.class);
        usageEventRepository = mock(ByokUsageEventRepository.class);
        auditService = mock(AuditService.class);

        byte[] keyBytes = new byte[32];
        for (int i = 0; i < keyBytes.length; i++) {
            keyBytes[i] = (byte) (i + 1);
        }
        String keyBase64 = Base64.getEncoder().encodeToString(keyBytes);

        AppProperties props = new AppProperties(
                "test",
                "0.1.0",
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Firebase(false, "", ""),
                new AppProperties.Security(keyBase64),
                new AppProperties.Ssrf(false, false),
                new AppProperties.ConnectionPool(5, 32, 8000),
                new AppProperties.Schema(300, 15),
                new AppProperties.Ai("GEMINI", "", "", "gemini-2.5-flash", 5000),
                new AppProperties.Governance(500),
                new AppProperties.Execution(300, 15, 500, 100),
                new AppProperties.Results(600, 500, 64)
        );
        vault = new AeadCredentialVault(props);
        service = new ByokCredentialService(
                workspaceService,
                credentialRepository,
                usageEventRepository,
                vault,
                auditService
        );
        ctx = new SecurityContext("user-1", "fb-1", "alice@example.com", "Alice", UserRole.APPLICATION_USER);

        when(workspaceService.getWorkspace(any(), anyString())).thenReturn(
                new WorkspaceDto("ws-1", "Main", "BYOK", OffsetDateTime.now(), OffsetDateTime.now())
        );
        when(credentialRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(usageEventRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void maskApiKeyHidesSecretMaterial() {
        assertThat(ByokCredentialService.maskApiKey("AIzaSyFakeSecretKeyValue1234"))
                .isEqualTo("AIza...1234");
        assertThat(ByokCredentialService.maskApiKey("short1")).isEqualTo("****t1");
    }

    @Test
    void createCredentialEncryptsWithAadAndNeverReturnsSecret() {
        when(credentialRepository.countByWorkspaceIdAndStatus("ws-1", "ACTIVE")).thenReturn(0L);
        when(credentialRepository.findAllByWorkspaceIdAndActive("ws-1", 1)).thenReturn(List.of());

        String rawKey = "AIzaSyExampleKeyValueForTest9988";
        ByokCredentialDto dto = service.createCredential(
                ctx,
                "ws-1",
                new CreateByokCredentialRequest("Gemini Prod", "GEMINI", null, "gemini-2.5-flash", rawKey, true)
        );

        assertThat(dto.label()).isEqualTo("Gemini Prod");
        assertThat(dto.providerType()).isEqualTo("GEMINI");
        assertThat(dto.maskedHint()).isEqualTo("AIza...9988");
        assertThat(dto.keyFingerprint()).hasSize(64);
        assertThat(dto.active()).isTrue();
        assertThat(dto.status()).isEqualTo("ACTIVE");
        assertThat(dto.usageCount()).isZero();
        assertThat(dto.uptimeSeconds()).isGreaterThanOrEqualTo(0L);
    }

    @Test
    void revokeWipesCiphertextAndPreventsReactivation() {
        ByokCredentialEntity entity = new ByokCredentialEntity(
                "cred-1", "ws-1", "user-1", "OpenAI Dev", "OPENAI_COMPATIBLE",
                null, "gpt-4o-mini", ByokCredentialService.sha256Hex("sk-test-1234567890"),
                "sk-t...7890", "cipher", "iv", true
        );
        when(credentialRepository.findByIdAndWorkspaceId("cred-1", "ws-1")).thenReturn(Optional.of(entity));

        ByokCredentialDto revoked = service.revokeCredential(ctx, "ws-1", "cred-1");
        assertThat(revoked.status()).isEqualTo("REVOKED");
        assertThat(revoked.active()).isFalse();
        assertThat(revoked.revokedAt()).isNotNull();
        assertThat(entity.getEncryptedApiKey()).isEqualTo("REVOKED");
        assertThat(entity.getEncryptionIv()).isEqualTo("REVOKED");

        assertThatThrownBy(() -> service.activateCredential(ctx, "ws-1", "cred-1"))
                .isInstanceOf(ByokCredentialBadRequestException.class)
                .hasMessageContaining("revoked");
    }

    @Test
    void resolveActiveSecretDecryptsOnlyForMatchingWorkspaceAndOwnerAad() {
        String rawKey = "sk-proj-RealLookingSecretKeyForUnitTest1234";
        AeadCredentialVault.EncryptedSecret secret = vault.encrypt(rawKey, "ws-1", "user-1", "cred-42");
        ByokCredentialEntity entity = new ByokCredentialEntity(
                "cred-42", "ws-1", "user-1", "Primary", "OPENAI_COMPATIBLE",
                null, "gpt-4o-mini", ByokCredentialService.sha256Hex(rawKey),
                "sk-p...1234", secret.ciphertextBase64(), secret.ivBase64(), true
        );
        when(credentialRepository.findFirstByWorkspaceIdAndStatusAndActive("ws-1", "ACTIVE", 1))
                .thenReturn(Optional.of(entity));

        Optional<ByokCredentialService.ResolvedByokSecret> resolved = service.resolveActiveSecret(ctx, "ws-1");
        assertThat(resolved).isPresent();
        assertThat(resolved.get().plaintextApiKey()).isEqualTo(rawKey);
        assertThat(resolved.get().modelName()).isEqualTo("gpt-4o-mini");

        // Verify cross-workspace tampering fails AES-GCM authentication
        assertThatThrownBy(() -> vault.decrypt(
                secret.ciphertextBase64(),
                secret.ivBase64(),
                "ws-other",
                "user-1",
                "cred-42"
        )).hasMessageContaining("decrypt");
    }
}
