package com.querymind.common.exception;

import com.querymind.ai.AiProviderException;
import com.querymind.byok.ByokCredentialBadRequestException;
import com.querymind.byok.ByokCredentialNotFoundException;
import com.querymind.common.api.ApiError;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import com.querymind.connection.ConnectionNotFoundException;
import com.querymind.connection.ConnectionSecurityException;
import com.querymind.connection.DatabaseConnectivityException;
import com.querymind.execution.ApprovalConflictException;
import com.querymind.execution.ApprovalExpiredException;
import com.querymind.execution.ApprovalNotFoundException;
import com.querymind.query.QuerySessionConflictException;
import com.querymind.query.QuerySessionNotFoundException;
import com.querymind.results.ResultBufferExpiredException;
import com.querymind.savedquery.SavedQueryNotFoundException;
import com.querymind.workspace.WorkspaceAccessDeniedException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Centralized exception handler mapping failures to safe, consistent ApiResponse envelopes.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        List<String> details = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .toList();
        return buildError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Request validation failed.", details, request);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiResponse<Void>> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        List<String> details = ex.getConstraintViolations().stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .toList();
        return buildError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Request constraint violation.", details, request);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingServletRequestParameterException.class})
    public ResponseEntity<ApiResponse<Void>> handleMalformedRequest(
            Exception ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Malformed or incomplete request.", null, request);
    }

    @ExceptionHandler(WorkspaceAccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleWorkspaceAccessDenied(
            WorkspaceAccessDeniedException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.FORBIDDEN, "FORBIDDEN", ex.getMessage(), null, request);
    }

    @ExceptionHandler(ConnectionSecurityException.class)
    public ResponseEntity<ApiResponse<Void>> handleConnectionSecurity(
            ConnectionSecurityException ex,
            HttpServletRequest request
    ) {
        HttpStatus status = "SSRF_EGRESS_BLOCKED".equals(ex.errorCode())
                ? HttpStatus.FORBIDDEN
                : HttpStatus.BAD_REQUEST;
        return buildError(status, ex.errorCode(), ex.getMessage(), null, request);
    }

    @ExceptionHandler({
        ConnectionNotFoundException.class,
        QuerySessionNotFoundException.class,
        ApprovalNotFoundException.class,
        ByokCredentialNotFoundException.class
    })
    public ResponseEntity<ApiResponse<Void>> handleDomainNotFound(
            RuntimeException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.NOT_FOUND, "NOT_FOUND", ex.getMessage(), null, request);
    }

    @ExceptionHandler(ApprovalConflictException.class)
    public ResponseEntity<ApiResponse<Void>> handleApprovalConflict(
            ApprovalConflictException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.CONFLICT, "APPROVAL_CONFLICT", ex.getMessage(), null, request);
    }

    @ExceptionHandler({ApprovalExpiredException.class, ResultBufferExpiredException.class})
    public ResponseEntity<ApiResponse<Void>> handleGone(
            RuntimeException ex,
            HttpServletRequest request
    ) {
        String code = ex instanceof ResultBufferExpiredException ? "RESULT_EXPIRED" : "APPROVAL_EXPIRED";
        return buildError(HttpStatus.GONE, code, ex.getMessage(), null, request);
    }

    @ExceptionHandler(QuerySessionConflictException.class)
    public ResponseEntity<ApiResponse<Void>> handleSessionConflict(
            QuerySessionConflictException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.CONFLICT, "SESSION_CONNECTION_MISMATCH", ex.getMessage(), null, request);
    }

    @ExceptionHandler(DatabaseConnectivityException.class)
    public ResponseEntity<ApiResponse<Void>> handleDatabaseConnectivity(
            DatabaseConnectivityException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.UNPROCESSABLE_ENTITY, "DATABASE_CONNECTIVITY_ERROR", ex.getMessage(), null, request);
    }

    @ExceptionHandler(ByokCredentialBadRequestException.class)
    public ResponseEntity<ApiResponse<Void>> handleByokBadRequest(
            ByokCredentialBadRequestException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.BAD_REQUEST, "BYOK_INVALID_REQUEST", ex.getMessage(), null, request);
    }

    @ExceptionHandler(AiProviderException.class)
    public ResponseEntity<ApiResponse<Void>> handleAiProvider(
            AiProviderException ex,
            HttpServletRequest request
    ) {
        return buildError(ex.httpStatus(), ex.errorCode(), ex.getMessage(), null, request);
    }

    @ExceptionHandler(SavedQueryNotFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleSavedQueryNotFound(
            SavedQueryNotFoundException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.NOT_FOUND, "SAVED_QUERY_NOT_FOUND", ex.getMessage(), null, request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotFound(
            NoResourceFoundException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.NOT_FOUND, "NOT_FOUND", "Requested resource was not found.", null, request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiResponse<Void>> handleMethodNotAllowed(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest request
    ) {
        return buildError(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "HTTP method is not supported.", null, request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(
            Exception ex,
            HttpServletRequest request
    ) {
        String traceId = resolveTraceId(request);
        String causeType = ex.getCause() != null ? ex.getCause().getClass().getSimpleName() : "none";
        log.error("Unhandled application error [traceId={}, type={}, cause={}]", traceId, ex.getClass().getSimpleName(), causeType);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.error(new ApiError("INTERNAL_ERROR", "An unexpected internal error occurred."), traceId));
    }

    private ResponseEntity<ApiResponse<Void>> buildError(
            HttpStatus status,
            String code,
            String message,
            List<String> details,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(status)
                .body(ApiResponse.error(new ApiError(code, message, details), resolveTraceId(request)));
    }

    private String resolveTraceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }
}
