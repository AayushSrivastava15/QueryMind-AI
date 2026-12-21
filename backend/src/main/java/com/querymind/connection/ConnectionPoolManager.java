package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import jakarta.annotation.PreDestroy;
import java.util.Collection;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Tenant-isolated target connection pool registry with automatic version invalidation and eviction (C5).
 */
@Component
public class ConnectionPoolManager {

    private static final Logger log = LoggerFactory.getLogger(ConnectionPoolManager.class);

    private final AppProperties appProperties;
    private final TargetDataSourceFactory dataSourceFactory;
    private final Map<String, PoolEntry> pools = new LinkedHashMap<>(16, 0.75f, true);

    public ConnectionPoolManager(
            AppProperties appProperties,
            TargetDataSourceFactory dataSourceFactory
    ) {
        this.appProperties = appProperties;
        this.dataSourceFactory = dataSourceFactory;
    }

    public synchronized DataSource acquirePool(
            DatabaseAdapter adapter,
            ConnectionTargetSpec spec,
            String decryptedPassword
    ) {
        PoolEntry existing = pools.get(spec.connectionId());
        if (existing != null) {
            if (existing.configVersion() == spec.configVersion()) {
                return existing.dataSource();
            }
            pools.remove(spec.connectionId());
            closeQuietly(existing.dataSource(), spec.connectionId());
        }

        int maxPools = appProperties.connectionPool().maxTotalPools();
        while (pools.size() >= maxPools && !pools.isEmpty()) {
            Iterator<Map.Entry<String, PoolEntry>> it = pools.entrySet().iterator();
            Map.Entry<String, PoolEntry> eldest = it.next();
            it.remove();
            closeQuietly(eldest.getValue().dataSource(), eldest.getKey());
        }

        DataSource created = dataSourceFactory.createDataSource(
                adapter,
                spec,
                decryptedPassword,
                appProperties.connectionPool()
        );
        pools.put(spec.connectionId(), new PoolEntry(spec.workspaceId(), spec.configVersion(), created));
        return created;
    }

    public synchronized void evictPool(String connectionId) {
        PoolEntry removed = pools.remove(connectionId);
        if (removed != null) {
            closeQuietly(removed.dataSource(), connectionId);
        }
    }

    public synchronized void evictWorkspacePools(String workspaceId) {
        Iterator<Map.Entry<String, PoolEntry>> it = pools.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, PoolEntry> entry = it.next();
            if (workspaceId.equals(entry.getValue().workspaceId())) {
                it.remove();
                closeQuietly(entry.getValue().dataSource(), entry.getKey());
            }
        }
    }

    public synchronized void evictPools(Collection<String> connectionIds) {
        for (String id : connectionIds) {
            evictPool(id);
        }
    }

    public synchronized boolean hasActivePool(String connectionId) {
        return pools.containsKey(connectionId);
    }

    @PreDestroy
    public synchronized void shutdownAll() {
        for (Map.Entry<String, PoolEntry> entry : pools.entrySet()) {
            closeQuietly(entry.getValue().dataSource(), entry.getKey());
        }
        pools.clear();
    }

    public void closeEphemeral(DataSource ds) {
        closeQuietly(ds, "ephemeral-probe");
    }

    private void closeQuietly(DataSource ds, String label) {
        if (ds instanceof AutoCloseable closeable) {
            try {
                closeable.close();
            } catch (Exception ex) {
                log.warn("Failed to close target connection pool [id={}, type={}]", label, ex.getClass().getSimpleName());
            }
        }
    }

    private record PoolEntry(String workspaceId, long configVersion, DataSource dataSource) {
    }
}
