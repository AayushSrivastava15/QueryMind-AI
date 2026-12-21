package com.querymind.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Loopback-only local session verifier active exclusively under the {@code desktop} Spring profile.
 * Validates the per-launch random session token injected by the Electron main process so users
 * can work offline without Firebase Auth while keeping local endpoints protected from other processes.
 */
@Component
@Primary
@Profile("desktop")
public class DesktopLocalTokenVerifier implements TokenVerifier {

    private final String expectedSessionToken;

    public DesktopLocalTokenVerifier(
            @Value("${querymind.desktop.session-token:}") String expectedSessionToken
    ) {
        this.expectedSessionToken = expectedSessionToken == null ? "" : expectedSessionToken.trim();
    }

    @Override
    public VerifiedTokenClaims verifyIdToken(String idToken) {
        if (!StringUtils.hasText(expectedSessionToken)) {
            throw new InvalidTokenException("Desktop session token is not configured.");
        }
        if (!StringUtils.hasText(idToken)) {
            throw new InvalidTokenException("Missing desktop session token.");
        }
        boolean match = MessageDigest.isEqual(
                expectedSessionToken.getBytes(StandardCharsets.UTF_8),
                idToken.trim().getBytes(StandardCharsets.UTF_8)
        );
        if (!match) {
            throw new InvalidTokenException("Invalid desktop session token.");
        }
        return new VerifiedTokenClaims(
                "local-desktop-user",
                "local@querymind.desktop",
                "Local Desktop User",
                true
        );
    }
}
