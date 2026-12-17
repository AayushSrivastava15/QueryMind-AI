package com.querymind.auth;

/**
 * Authoritative server-side security context extracted from verified identity and DB user state.
 */
public record SecurityContext(
        String userId,
        String firebaseUid,
        String email,
        String displayName,
        com.querymind.user.UserRole role
) {
}
