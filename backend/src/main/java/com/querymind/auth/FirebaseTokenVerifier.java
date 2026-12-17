package com.querymind.auth;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.querymind.common.config.AppProperties;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Verifies Firebase ID tokens using the Firebase Admin SDK.
 * Fails closed when Firebase is disabled or unconfigured.
 */
@Component
public class FirebaseTokenVerifier implements TokenVerifier {

    private final FirebaseAuth firebaseAuth;

    public FirebaseTokenVerifier(AppProperties appProperties) {
        AppProperties.Firebase cfg = appProperties.firebase();
        if (!cfg.enabled()) {
            this.firebaseAuth = null;
            return;
        }
        try {
            FirebaseApp app = initializeAppIfNeeded(cfg);
            this.firebaseAuth = FirebaseAuth.getInstance(app);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to initialize Firebase Admin SDK.", ex);
        }
    }

    private FirebaseApp initializeAppIfNeeded(AppProperties.Firebase cfg) throws IOException {
        if (!FirebaseApp.getApps().isEmpty()) {
            return FirebaseApp.getInstance();
        }
        FirebaseOptions.Builder builder = FirebaseOptions.builder();
        if (StringUtils.hasText(cfg.credentialsPath())) {
            try (InputStream stream = new FileInputStream(cfg.credentialsPath())) {
                builder.setCredentials(GoogleCredentials.fromStream(stream));
            }
        } else {
            builder.setCredentials(GoogleCredentials.getApplicationDefault());
        }
        if (StringUtils.hasText(cfg.projectId())) {
            builder.setProjectId(cfg.projectId());
        }
        return FirebaseApp.initializeApp(builder.build());
    }

    @Override
    public VerifiedTokenClaims verifyIdToken(String idToken) {
        if (firebaseAuth == null) {
            throw new InvalidTokenException("Authentication provider is not enabled.");
        }
        try {
            FirebaseToken decoded = firebaseAuth.verifyIdToken(idToken, true);
            String email = decoded.getEmail();
            if (!StringUtils.hasText(email)) {
                throw new InvalidTokenException("Authenticated identity is missing an email claim.");
            }
            return new VerifiedTokenClaims(
                    decoded.getUid(),
                    email,
                    decoded.getName(),
                    decoded.isEmailVerified()
            );
        } catch (FirebaseAuthException ex) {
            throw new InvalidTokenException("Invalid or expired authentication token.", ex);
        }
    }
}
