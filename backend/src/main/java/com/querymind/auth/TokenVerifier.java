package com.querymind.auth;

/**
 * Contract for verifying bearer identity tokens (implemented by FirebaseTokenVerifier in production).
 */
public interface TokenVerifier {

    VerifiedTokenClaims verifyIdToken(String idToken);
}
