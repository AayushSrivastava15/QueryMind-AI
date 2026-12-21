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
        Firebase firebase,
        Security security,
        Ssrf ssrf,
        ConnectionPool connectionPool,
        Schema schema,
        Ai ai,
        Governance governance
) {
    public AppProperties {
        cors = cors == null ? new Cors(List.of()) : cors;
        firebase = firebase == null ? new Firebase(false, "", "") : firebase;
        security = security == null ? new Security("") : security;
        ssrf = ssrf == null ? new Ssrf(false, false) : ssrf;
        connectionPool = connectionPool == null ? new ConnectionPool(5, 32, 8000) : connectionPool;
        schema = schema == null ? new Schema(300, 15) : schema;
        ai = ai == null ? new Ai("OPENAI_COMPATIBLE", "", "", "", 30000) : ai;
        governance = governance == null ? new Governance(500) : governance;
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

    public record Security(String masterKeyBase64) {
    }

    public record Ssrf(
            boolean allowLoopback,
            boolean allowPrivateNetworks
    ) {
    }

    public record ConnectionPool(
            int maxPoolSizePerConnection,
            int maxTotalPools,
            long connectTimeoutMs
    ) {
        public ConnectionPool {
            maxPoolSizePerConnection = maxPoolSizePerConnection > 0 ? maxPoolSizePerConnection : 5;
            maxTotalPools = maxTotalPools > 0 ? maxTotalPools : 32;
            connectTimeoutMs = connectTimeoutMs > 0 ? connectTimeoutMs : 8000;
        }
    }

    public record Schema(
            long cacheTtlSeconds,
            int maxRetrievedTables
    ) {
        public Schema {
            cacheTtlSeconds = cacheTtlSeconds > 0 ? cacheTtlSeconds : 300;
            maxRetrievedTables = maxRetrievedTables > 0 ? maxRetrievedTables : 15;
        }
    }

    public record Ai(
            String providerType,
            String baseUrl,
            String apiKey,
            String defaultModel,
            long timeoutMs
    ) {
        public Ai {
            providerType = providerType == null || providerType.isBlank() ? "OPENAI_COMPATIBLE" : providerType;
            timeoutMs = timeoutMs > 0 ? timeoutMs : 30000;
        }
    }

    public record Governance(int defaultSelectRowLimit) {
        public Governance {
            defaultSelectRowLimit = defaultSelectRowLimit > 0 ? defaultSelectRowLimit : 500;
        }
    }
}
