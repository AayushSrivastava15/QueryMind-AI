package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * AES-256-GCM credential vault binding ciphertext to (workspaceId, userId, connectionId) AAD (ADR-007).
 */
@Component
public class AeadCredentialVault {

    private static final String CIPHER_ALGORITHM = "AES/GCM/NoPadding";
    private static final int KEY_BYTES = 32;
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final AppProperties appProperties;
    private final SecureRandom secureRandom = new SecureRandom();

    public AeadCredentialVault(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public EncryptedSecret encrypt(
            String plaintext,
            String workspaceId,
            String userId,
            String connectionId
    ) {
        if (!StringUtils.hasText(plaintext)) {
            throw new ConnectionSecurityException("INVALID_CREDENTIAL", "Database password must not be empty.");
        }
        SecretKey key = resolveMasterKey();
        byte[] iv = new byte[IV_BYTES];
        secureRandom.nextBytes(iv);

        try {
            Cipher cipher = Cipher.getInstance(CIPHER_ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(buildAad(workspaceId, userId, connectionId));
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            return new EncryptedSecret(
                    Base64.getEncoder().encodeToString(ciphertext),
                    Base64.getEncoder().encodeToString(iv)
            );
        } catch (GeneralSecurityException ex) {
            throw new ConnectionSecurityException("CREDENTIAL_ENCRYPTION_FAILED", "Failed to encrypt database credentials.");
        }
    }

    public String decrypt(
            String ciphertextBase64,
            String ivBase64,
            String workspaceId,
            String userId,
            String connectionId
    ) {
        SecretKey key = resolveMasterKey();
        try {
            byte[] ciphertext = Base64.getDecoder().decode(ciphertextBase64);
            byte[] iv = Base64.getDecoder().decode(ivBase64);
            if (iv.length != IV_BYTES) {
                throw new ConnectionSecurityException("CREDENTIAL_INTEGRITY_ERROR", "Invalid credential IV length.");
            }
            Cipher cipher = Cipher.getInstance(CIPHER_ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(buildAad(workspaceId, userId, connectionId));
            byte[] plaintext = cipher.doFinal(ciphertext);
            return new String(plaintext, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException | GeneralSecurityException ex) {
            throw new ConnectionSecurityException(
                    "CREDENTIAL_INTEGRITY_ERROR",
                    "Failed to verify or decrypt stored credentials for this workspace context."
            );
        }
    }

    private SecretKey resolveMasterKey() {
        String encoded = appProperties.security().masterKeyBase64();
        if (!StringUtils.hasText(encoded)) {
            throw new ConnectionSecurityException(
                    "CREDENTIAL_VAULT_UNCONFIGURED",
                    "Credential vault master key is not configured on the server."
            );
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(encoded.trim());
        } catch (IllegalArgumentException ex) {
            throw new ConnectionSecurityException(
                    "CREDENTIAL_VAULT_UNCONFIGURED",
                    "Credential vault master key is not valid Base64."
            );
        }
        if (decoded.length != KEY_BYTES) {
            throw new ConnectionSecurityException(
                    "CREDENTIAL_VAULT_UNCONFIGURED",
                    "Credential vault master key must be exactly 256 bits (32 bytes)."
            );
        }
        return new SecretKeySpec(decoded, "AES");
    }

    private byte[] buildAad(String workspaceId, String userId, String connectionId) {
        if (!StringUtils.hasText(workspaceId) || !StringUtils.hasText(userId) || !StringUtils.hasText(connectionId)) {
            throw new ConnectionSecurityException("INVALID_AAD_CONTEXT", "Complete tenant AAD context is required.");
        }
        String aad = workspaceId + "|" + userId + "|" + connectionId;
        return aad.getBytes(StandardCharsets.UTF_8);
    }

    public record EncryptedSecret(String ciphertextBase64, String ivBase64) {
    }
}
