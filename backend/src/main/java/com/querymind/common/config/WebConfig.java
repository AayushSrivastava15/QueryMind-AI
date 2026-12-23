package com.querymind.common.config;

import java.util.ArrayList;
import java.util.List;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Configures strict origin-based CORS policy from externalized AppProperties.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AppProperties appProperties;

    public WebConfig(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        List<String> originPatterns = new ArrayList<>(appProperties.cors().allowedOrigins());
        // In non-production dev environments, allow Electron desktop's dynamic loopback UI port
        // to reach the shared backend API without wildcarding remote hosts.
        if (!"production".equalsIgnoreCase(appProperties.environment())) {
            if (!originPatterns.contains("http://localhost:*")) {
                originPatterns.add("http://localhost:*");
            }
            if (!originPatterns.contains("http://127.0.0.1:*")) {
                originPatterns.add("http://127.0.0.1:*");
            }
        }
        if (originPatterns.isEmpty()) {
            return;
        }
        registry.addMapping("/api/**")
                .allowedOriginPatterns(originPatterns.toArray(String[]::new))
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Content-Type", "Authorization", "X-Correlation-Id", "Idempotency-Key")
                .exposedHeaders("X-Correlation-Id")
                .allowCredentials(true)
                .maxAge(3600);
    }
}
