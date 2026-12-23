package com.querymind.auth;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Dual-mode token verifier active exclusively under the {@code desktop} Spring profile:
 * <ol>
 *   <li><b>Local Offline Mode:</b> Validates the per-launch random session token injected by Electron.</li>
 *   <li><b>Authenticated Cloud Identity:</b> Cryptographically verifies Firebase RS256 ID tokens against
 *       Google's public X.509 certificates without bundling any service-account private keys in the desktop binary.</li>
 * </ol>
 */
@Component
@Primary
@Profile("desktop")
public class DesktopLocalTokenVerifier implements TokenVerifier {

    private static final String GOOGLE_SECURETOKEN_CERTS_URL =
            "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
    private static final String ISSUER_PREFIX = "https://securetoken.google.com/";
    private static final long CLOCK_SKEW_SECONDS = 60L;
    private static final long DEFAULT_CERT_CACHE_SECONDS = 3600L;
    private static final Pattern MAX_AGE_PATTERN = Pattern.compile("max-age=(\\d+)");
    private static final TypeReference<Map<String, String>> CERT_MAP_TYPE = new TypeReference<>() {};

    @FunctionalInterface
    interface PublicKeyResolver {
        PublicKey resolveKey(String kid, boolean forceRefresh);
    }

    private final String expectedSessionToken;
    private final String expectedProjectId;
    private final ObjectMapper objectMapper;
    private final PublicKeyResolver keyResolver;

    private volatile Map<String, PublicKey> cachedKeys = Map.of();
    private volatile Instant cacheExpiresAt = Instant.EPOCH;
    private final Object cacheLock = new Object();

    @Autowired
    public DesktopLocalTokenVerifier(
            @Value("${querymind.desktop.session-token:}") String expectedSessionToken,
            @Value("${querymind.firebase.project-id:}") String expectedProjectId,
            ObjectMapper objectMapper
    ) {
        this.expectedSessionToken = expectedSessionToken == null ? "" : expectedSessionToken.trim();
        this.expectedProjectId = expectedProjectId == null ? "" : expectedProjectId.trim();
        this.objectMapper = objectMapper;
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        this.keyResolver = (kid, forceRefresh) -> resolveGooglePublicKey(httpClient, kid, forceRefresh);
    }

    DesktopLocalTokenVerifier(
            String expectedSessionToken,
            String expectedProjectId,
            ObjectMapper objectMapper,
            PublicKeyResolver keyResolver
    ) {
        this.expectedSessionToken = expectedSessionToken == null ? "" : expectedSessionToken.trim();
        this.expectedProjectId = expectedProjectId == null ? "" : expectedProjectId.trim();
        this.objectMapper = objectMapper;
        this.keyResolver = keyResolver;
    }

    @Override
    public VerifiedTokenClaims verifyIdToken(String idToken) {
        if (!StringUtils.hasText(idToken)) {
            throw new InvalidTokenException("Missing authentication token.");
        }
        String trimmed = idToken.trim();

        // 1. Check per-launch Desktop Local Mode token first (constant-time comparison)
        if (StringUtils.hasText(expectedSessionToken)
                && MessageDigest.isEqual(
                        expectedSessionToken.getBytes(StandardCharsets.UTF_8),
                        trimmed.getBytes(StandardCharsets.UTF_8))) {
            return new VerifiedTokenClaims(
                    "local-desktop-user",
                    "local@querymind.desktop",
                    "Local Desktop User",
                    true
            );
        }

        // 2. If token is a 3-part JWT, verify as a Firebase RS256 ID token
        String[] parts = trimmed.split("\\.");
        if (parts.length == 3) {
            return verifyFirebaseJwt(parts[0], parts[1], parts[2]);
        }

        throw new InvalidTokenException("Invalid desktop authentication token.");
    }

    private VerifiedTokenClaims verifyFirebaseJwt(String headerB64, String payloadB64, String signatureB64) {
        try {
            byte[] headerBytes = Base64.getUrlDecoder().decode(headerB64);
            byte[] payloadBytes = Base64.getUrlDecoder().decode(payloadB64);
            byte[] signatureBytes = Base64.getUrlDecoder().decode(signatureB64);

            JsonNode header = objectMapper.readTree(headerBytes);
            String alg = header.path("alg").asText("");
            String kid = header.path("kid").asText("");
            if (!"RS256".equals(alg) || !StringUtils.hasText(kid)) {
                throw new InvalidTokenException("Unsupported JWT algorithm or missing key ID.");
            }

            PublicKey publicKey = keyResolver.resolveKey(kid, false);
            if (publicKey == null) {
                publicKey = keyResolver.resolveKey(kid, true);
            }
            if (publicKey == null) {
                throw new InvalidTokenException("Signing key ID was not found in Google SecureToken certificates.");
            }

            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(publicKey);
            verifier.update((headerB64 + "." + payloadB64).getBytes(StandardCharsets.US_ASCII));
            if (!verifier.verify(signatureBytes)) {
                throw new InvalidTokenException("Invalid JWT cryptographic signature.");
            }

            JsonNode claims = objectMapper.readTree(payloadBytes);
            long nowEpochSec = Instant.now().getEpochSecond();
            long exp = claims.path("exp").asLong(0L);
            long iat = claims.path("iat").asLong(0L);
            if (exp <= 0L || nowEpochSec - CLOCK_SKEW_SECONDS >= exp) {
                throw new InvalidTokenException("Authentication token has expired.");
            }
            if (iat <= 0L || iat > nowEpochSec + CLOCK_SKEW_SECONDS) {
                throw new InvalidTokenException("Authentication token has an invalid issue timestamp.");
            }

            String aud = claims.path("aud").asText("").trim();
            String iss = claims.path("iss").asText("").trim();
            if (!StringUtils.hasText(aud) || !iss.equals(ISSUER_PREFIX + aud)) {
                throw new InvalidTokenException("Authentication token issuer or audience is invalid.");
            }
            if (StringUtils.hasText(expectedProjectId) && !expectedProjectId.equals(aud)) {
                throw new InvalidTokenException("Authentication token audience does not match configured project.");
            }

            String sub = claims.path("sub").asText("").trim();
            if (!StringUtils.hasText(sub) || sub.length() > 128) {
                throw new InvalidTokenException("Authentication token subject is missing or invalid.");
            }

            String email = claims.path("email").asText("").trim();
            if (!StringUtils.hasText(email)) {
                throw new InvalidTokenException("Authenticated identity is missing an email claim.");
            }

            String name = claims.hasNonNull("name") ? claims.get("name").asText(null) : null;
            boolean emailVerified = claims.path("email_verified").asBoolean(false);

            return new VerifiedTokenClaims(sub, email, name, emailVerified);
        } catch (InvalidTokenException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new InvalidTokenException("Invalid or malformed authentication token.", ex);
        }
    }

    private PublicKey resolveGooglePublicKey(HttpClient httpClient, String kid, boolean forceRefresh) {
        Instant now = Instant.now();
        if (!forceRefresh && now.isBefore(cacheExpiresAt)) {
            return cachedKeys.get(kid);
        }
        synchronized (cacheLock) {
            now = Instant.now();
            if (!forceRefresh && now.isBefore(cacheExpiresAt)) {
                return cachedKeys.get(kid);
            }
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(GOOGLE_SECURETOKEN_CERTS_URL))
                        .timeout(Duration.ofSeconds(6))
                        .GET()
                        .build();
                HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                if (res.statusCode() != 200) {
                    throw new InvalidTokenException("Unable to fetch Google public signing certificates.");
                }
                Map<String, String> pemByKid = objectMapper.readValue(res.body(), CERT_MAP_TYPE);
                CertificateFactory cf = CertificateFactory.getInstance("X.509");
                Map<String, PublicKey> parsed = new HashMap<>();
                for (Map.Entry<String, String> entry : pemByKid.entrySet()) {
                    X509Certificate cert = (X509Certificate) cf.generateCertificate(
                            new ByteArrayInputStream(entry.getValue().getBytes(StandardCharsets.UTF_8))
                    );
                    parsed.put(entry.getKey(), cert.getPublicKey());
                }
                long maxAgeSec = parseMaxAgeSeconds(res.headers().firstValue("Cache-Control").orElse(""));
                this.cachedKeys = Collections.unmodifiableMap(parsed);
                this.cacheExpiresAt = Instant.now().plusSeconds(maxAgeSec);
                return this.cachedKeys.get(kid);
            } catch (InvalidTokenException ex) {
                throw ex;
            } catch (Exception ex) {
                throw new InvalidTokenException("Unable to verify token against Google public certificates.", ex);
            }
        }
    }

    private long parseMaxAgeSeconds(String cacheControl) {
        Matcher matcher = MAX_AGE_PATTERN.matcher(cacheControl);
        if (matcher.find()) {
            try {
                long val = Long.parseLong(matcher.group(1));
                if (val > 60L) {
                    return val;
                }
            } catch (NumberFormatException ignored) {
                // fall back to default TTL
            }
        }
        return DEFAULT_CERT_CACHE_SECONDS;
    }
}
