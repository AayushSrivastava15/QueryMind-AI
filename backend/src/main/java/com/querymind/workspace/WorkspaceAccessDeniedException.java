package com.querymind.workspace;

/**
 * Thrown when an authenticated user attempts to access or modify a workspace they do not own.
 */
public class WorkspaceAccessDeniedException extends RuntimeException {

    public WorkspaceAccessDeniedException(String message) {
        super(message);
    }
}
