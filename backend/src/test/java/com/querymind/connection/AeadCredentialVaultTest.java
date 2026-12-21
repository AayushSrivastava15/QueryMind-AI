package com.querymind.connection;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.querymind.common.config.AppProperties;
import java.util.Base64;
import org.junit.jupiter.api.Test;

class AeadCredentialVaultTest {

    private static final String VALID_KEY =
            Base64.getEncoder().encodeToString("0123456789abcdef0123456789abcdef".getBytes());

    private AeadCredentialVault vaultWithKey(String base64Key) {
        AppProperties props = new AppProperties(
                "test", "0.1.0", null, null,
                new AppProperties.Security(base64Key),
                null, null, null, null, null
        );
        return new AeadCredentialVault(props);
    }

    @Test
    void encryptAndDecryptRoundTripSucceedsForMatchingTenantAad() {
        AeadCredentialVault vault = vaultWithKey(VALID_KEY);
        AeadCredentialVault.EncryptedSecret secret =
                vault.encrypt("SuperSecretDbPass!42", "ws-1", "user-1", "conn-1");

        assertThat(secret.ciphertextBase64()).doesNotContain("SuperSecretDbPass");
        String decrypted = vault.decrypt(
                secret.ciphertextBase64(),
                secret.ivBase64(),
                "ws-1",
                "user-1",
                "conn-1"
        );
        assertThat(decrypted).isEqualTo("SuperSecretDbPass!42");
    }

    @Test
    void decryptFailsClosedWhenAadContextDiffersAcrossTenantsOrConnections() {
        AeadCredentialVault vault = vaultWithKey(VALID_KEY);
        AeadCredentialVault.EncryptedSecret secret =
                vault.encrypt("SuperSecretDbPass!42", "ws-1", "user-1", "conn-1");

        assertThatThrownBy(() -> vault.decrypt(
                secret.ciphertextBase64(), secret.ivBase64(), "ws-2", "user-1", "conn-1"))
                .isInstanceOf(ConnectionSecurityException.class);

        assertThatThrownBy(() -> vault.decrypt(
                secret.ciphertextBase64(), secret.ivBase64(), "ws-1", "user-2", "conn-1"))
                .isInstanceOf(ConnectionSecurityException.class);

        assertThatThrownBy(() -> vault.decrypt(
                secret.ciphertextBase64(), secret.ivBase64(), "ws-1", "user-1", "conn-2"))
                .isInstanceOf(ConnectionSecurityException.class);
    }

    @Test
    void missingOrShortMasterKeyFailsClosed() {
        AeadCredentialVault unconfigured = vaultWithKey("");
        assertThatThrownBy(() -> unconfigured.encrypt("secret", "ws-1", "user-1", "conn-1"))
                .isInstanceOf(ConnectionSecurityException.class)
                .hasMessageContaining("master key");
    }
}
