package com.querymind.common.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Standardized safe error payload returned by the Application API.
 * Never includes internal stack traces, secrets, or raw driver details.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(
        String code,
        String message,
        List<String> details
) {
    public ApiError(String code, String message) {
        this(code, message, null);
    }
}
