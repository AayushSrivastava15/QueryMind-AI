package com.querymind.health;

import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.AppProperties;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Foundation health-check endpoint for service readiness verification.
 */
@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private final AppProperties appProperties;

    public HealthController(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<HealthStatus>> getHealth(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        String traceId = attr != null ? attr.toString() : "unknown";

        HealthStatus status = new HealthStatus(
                "UP",
                "querymind-backend",
                appProperties.version(),
                appProperties.environment()
        );
        return ResponseEntity.ok(ApiResponse.ok(status, traceId));
    }
}
