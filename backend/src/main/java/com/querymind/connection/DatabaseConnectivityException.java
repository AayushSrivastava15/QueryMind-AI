package com.querymind.connection;

/**
 * Thrown when a target database fails a connectivity or metadata operation.
 * Carries only sanitized, credential-free error summaries.
 */
public class DatabaseConnectivityException extends RuntimeException {

    public DatabaseConnectivityException(String sanitizedMessage) {
        super(sanitizedMessage);
    }
}
