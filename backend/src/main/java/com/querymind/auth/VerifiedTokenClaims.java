package com.querymind.auth;

/**
 * Verified identity claims extracted from a Firebase ID token.
 */
public record VerifiedTokenClaims(
        String uid,
        String email,
        String displayName,
        boolean emailVerified
) {
}
