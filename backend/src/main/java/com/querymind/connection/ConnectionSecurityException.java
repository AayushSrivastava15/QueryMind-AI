package com.querymind.connection;

/**
 * Thrown when a connection target violates SSRF egress policy, discrete-field rules, or AEAD integrity.
 */
public class ConnectionSecurityException extends RuntimeException {

    private final String errorCode;

    public ConnectionSecurityException(String errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public String errorCode() {
        return errorCode;
    }
}
