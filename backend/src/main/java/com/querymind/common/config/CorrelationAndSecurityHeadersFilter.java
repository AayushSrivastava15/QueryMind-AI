package com.querymind.common.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Assigns a validated correlation/trace ID per request and attaches baseline HTTP security headers.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationAndSecurityHeadersFilter extends OncePerRequestFilter {

    public static final String CORRELATION_HEADER = "X-Correlation-Id";
    public static final String TRACE_ID_ATTRIBUTE = "querymind.traceId";
    private static final Pattern SAFE_CORRELATION_ID = Pattern.compile("^[A-Za-z0-9\\-_.]{1,64}$");

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String incomingId = request.getHeader(CORRELATION_HEADER);
        String traceId = (incomingId != null && SAFE_CORRELATION_ID.matcher(incomingId).matches())
                ? incomingId
                : UUID.randomUUID().toString();

        request.setAttribute(TRACE_ID_ATTRIBUTE, traceId);
        MDC.put("traceId", traceId);

        response.setHeader(CORRELATION_HEADER, traceId);
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("X-Frame-Options", "DENY");
        response.setHeader("Referrer-Policy", "no-referrer");
        response.setHeader("Cache-Control", "no-store");

        try {
            filterChain.doFilter(request, response);
        } finally {
            MDC.remove("traceId");
        }
    }
}
