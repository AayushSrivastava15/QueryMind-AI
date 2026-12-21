package com.querymind.execution;

public class ApprovalExpiredException extends RuntimeException {
    public ApprovalExpiredException(String message) {
        super(message);
    }
}
