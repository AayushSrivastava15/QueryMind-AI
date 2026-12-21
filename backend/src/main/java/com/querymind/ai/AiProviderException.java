package com.querymind.ai;

import org.springframework.http.HttpStatus;

/**
 * Distinguishes upstream AI provider, rate-limit, configuration, and output errors from app errors.
 */
public class AiProviderException extends RuntimeException {

    private final String errorCode;
    private final HttpStatus httpStatus;

    public AiProviderException(String errorCode, HttpStatus httpStatus, String message) {
        super(message);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }

    public String errorCode() {
        return errorCode;
    }

    public HttpStatus httpStatus() {
        return httpStatus;
    }
}
