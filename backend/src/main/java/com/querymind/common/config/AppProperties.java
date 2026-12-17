package com.querymind.common.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized application configuration properties bound from application.properties / env vars.
 */
@ConfigurationProperties(prefix = "querymind")
public record AppProperties(
        String environment,
        String version,
        Cors cors,
        Firebase firebase
) {
    public AppProperties {
        cors = cors == null ? new Cors(List.of()) : cors;
        firebase = firebase == null ? new Firebase(false, "", "") : firebase;
    }

    public record Cors(List<String> allowedOrigins) {
        public Cors {
            allowedOrigins = allowedOrigins == null ? List.of() : List.copyOf(allowedOrigins);
        }
    }

    public record Firebase(
            boolean enabled,
            String credentialsPath,
            String projectId
    ) {
    }
}
