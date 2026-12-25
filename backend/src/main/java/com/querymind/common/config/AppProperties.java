package com.querymind.common.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;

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
        Governance governance,
        Execution execution,
        Results results
) {
    @ConstructorBinding
    public AppProperties {
        cors = cors == null ? new Cors(List.of()) : cors;
        firebase = firebase == null ? new Firebase(false, "", "") : firebase;
        security = security == null ? new Security("") : security;
        ssrf = ssrf == null ? new Ssrf(false, false) : ssrf;
        connectionPool = connectionPool == null ? new ConnectionPool(5, 32, 8000) : connectionPool;
        schema = schema == null ? new Schema(300, 15) : schema;
        ai = ai == null ? new Ai("OPENAI_COMPATIBLE", "", "", "", 30000, 50) : ai;
        governance = governance == null ? new Governance(500) : governance;
        execution = execution == null ? new Execution(300, 15, 500, 100) : execution;
        results = results == null ? new Results(600, 500, 64) : results;
    }

    public AppProperties(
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
        this(environment, version, cors, firebase, security, ssrf, connectionPool, schema, ai, governance, null, null);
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
            long timeoutMs,
            int managedTrialCredits
    ) {
        @ConstructorBinding
        public Ai {
            providerType = providerType == null || providerType.isBlank() ? "OPENAI_COMPATIBLE" : providerType;
            timeoutMs = timeoutMs > 0 ? timeoutMs : 30000;
            managedTrialCredits = managedTrialCredits > 0 ? managedTrialCredits : 50;
        }

        public Ai(
                String providerType,
                String baseUrl,
                String apiKey,
                String defaultModel,
                long timeoutMs
        ) {
            this(providerType, baseUrl, apiKey, defaultModel, timeoutMs, 50);
        }
    }

    public record Governance(int defaultSelectRowLimit) {
        public Governance {
            defaultSelectRowLimit = defaultSelectRowLimit > 0 ? defaultSelectRowLimit : 500;
        }
    }

    public record Execution(
            long approvalTtlSeconds,
            int queryTimeoutSeconds,
            int maxSelectRows,
            int maxWriteAffectedRows
    ) {
        public Execution {
            approvalTtlSeconds = approvalTtlSeconds > 0 ? approvalTtlSeconds : 300;
            queryTimeoutSeconds = queryTimeoutSeconds > 0 ? queryTimeoutSeconds : 15;
            maxSelectRows = maxSelectRows > 0 ? maxSelectRows : 500;
            maxWriteAffectedRows = maxWriteAffectedRows > 0 ? maxWriteAffectedRows : 100;
        }
    }

    public record Results(
            long bufferTtlSeconds,
            int maxExportRows,
            int maxBufferedResults
    ) {
        public Results {
            bufferTtlSeconds = bufferTtlSeconds > 0 ? bufferTtlSeconds : 600;
            maxExportRows = maxExportRows > 0 ? maxExportRows : 500;
            maxBufferedResults = maxBufferedResults > 0 ? maxBufferedResults : 64;
        }
    }
}
