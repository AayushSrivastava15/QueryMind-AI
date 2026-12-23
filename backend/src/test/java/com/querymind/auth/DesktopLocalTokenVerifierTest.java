package com.querymind.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.Signature;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class DesktopLocalTokenVerifierTest {

    private static final String SESSION_TOKEN = "desktop-random-session-token-12345";
    private static final String PROJECT_ID = "querymind-test-proj";
    private static final String KID = "key-2026-12";

    private static KeyPair rsaKeys;
    private static KeyPair attackerKeys;
    private static final ObjectMapper MAPPER = new ObjectMapper();

    @BeforeAll
    static void initKeys() throws Exception {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        rsaKeys = gen.generateKeyPair();
        attackerKeys = gen.generateKeyPair();
    }

    private DesktopLocalTokenVerifier createVerifier() {
        return new DesktopLocalTokenVerifier(
                SESSION_TOKEN,
                PROJECT_ID,
                MAPPER,
                (kid, force) -> KID.equals(kid) ? rsaKeys.getPublic() : null
        );
    }

    private String signJwt(Map<String, Object> header, Map<String, Object> claims, PrivateKey key) throws Exception {
        Base64.Encoder enc = Base64.getUrlEncoder().withoutPadding();
        String h = enc.encodeToString(MAPPER.writeValueAsBytes(header));
        String p = enc.encodeToString(MAPPER.writeValueAsBytes(claims));
        String signingInput = h + "." + p;
        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initSign(key);
        sig.update(signingInput.getBytes(StandardCharsets.US_ASCII));
        String s = enc.encodeToString(sig.sign());
        return signingInput + "." + s;
    }

    @Test
    void acceptsValidLocalDesktopSessionToken() {
        DesktopLocalTokenVerifier verifier = createVerifier();
        VerifiedTokenClaims claims = verifier.verifyIdToken(SESSION_TOKEN);
        assertEquals("local-desktop-user", claims.uid());
        assertEquals("local@querymind.desktop", claims.email());
    }

    @Test
    void acceptsValidSignedFirebaseRs256Jwt() throws Exception {
        DesktopLocalTokenVerifier verifier = createVerifier();
        long now = Instant.now().getEpochSecond();
        String jwt = signJwt(
                Map.of("alg", "RS256", "kid", KID, "typ", "JWT"),
                Map.of(
                        "iss", "https://securetoken.google.com/" + PROJECT_ID,
                        "aud", PROJECT_ID,
                        "sub", "firebase-uid-99",
                        "email", "alice@company.com",
                        "name", "Alice",
                        "email_verified", true,
                        "iat", now - 10,
                        "exp", now + 3600
                ),
                rsaKeys.getPrivate()
        );

        VerifiedTokenClaims verified = verifier.verifyIdToken(jwt);
        assertEquals("firebase-uid-99", verified.uid());
        assertEquals("alice@company.com", verified.email());
        assertEquals("Alice", verified.displayName());
        assertTrue(verified.emailVerified());
    }

    @Test
    void rejectsExpiredJwtWrongAudienceAndUntrustedSignature() throws Exception {
        DesktopLocalTokenVerifier verifier = createVerifier();
        long now = Instant.now().getEpochSecond();

        // Expired token
        String expiredJwt = signJwt(
                Map.of("alg", "RS256", "kid", KID),
                Map.of(
                        "iss", "https://securetoken.google.com/" + PROJECT_ID,
                        "aud", PROJECT_ID,
                        "sub", "uid-1",
                        "email", "alice@company.com",
                        "iat", now - 7200,
                        "exp", now - 3600
                ),
                rsaKeys.getPrivate()
        );
        assertThrows(InvalidTokenException.class, () -> verifier.verifyIdToken(expiredJwt));

        // Wrong audience / project
        String wrongProjectJwt = signJwt(
                Map.of("alg", "RS256", "kid", KID),
                Map.of(
                        "iss", "https://securetoken.google.com/other-project",
                        "aud", "other-project",
                        "sub", "uid-1",
                        "email", "alice@company.com",
                        "iat", now - 5,
                        "exp", now + 3600
                ),
                rsaKeys.getPrivate()
        );
        assertThrows(InvalidTokenException.class, () -> verifier.verifyIdToken(wrongProjectJwt));

        // Signed by untrusted RSA key
        String forgedJwt = signJwt(
                Map.of("alg", "RS256", "kid", KID),
                Map.of(
                        "iss", "https://securetoken.google.com/" + PROJECT_ID,
                        "aud", PROJECT_ID,
                        "sub", "uid-1",
                        "email", "alice@company.com",
                        "iat", now - 5,
                        "exp", now + 3600
                ),
                attackerKeys.getPrivate()
        );
        assertThrows(InvalidTokenException.class, () -> verifier.verifyIdToken(forgedJwt));

        // Invalid random bearer string
        assertThrows(InvalidTokenException.class, () -> verifier.verifyIdToken("not-a-valid-token"));
    }
}
