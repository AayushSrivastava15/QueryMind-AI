package com.querymind.auth;

/**
 * Thrown when an authentication token is missing, malformed, expired, or fails verification.
 */
public class InvalidTokenException extends RuntimeException {

    public InvalidTokenException(String message) {
        super(message);
    }

    public InvalidTokenException(String message, Throwable cause) {
        super(message, cause);
    }
}
