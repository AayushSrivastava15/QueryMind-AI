package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import com.zaxxer.hikari.HikariDataSource;
import com.zaxxer.hikari.pool.HikariPool;
import java.sql.SQLException;
import javax.sql.DataSource;
import org.springframework.stereotype.Component;

/**
 * Factory creating isolated physical DataSources for target databases.
 * Translates pool bootstrap failures into sanitized DatabaseConnectivityException errors.
 */
@Component
public class TargetDataSourceFactory {

    public DataSource createDataSource(
            DatabaseAdapter adapter,
            ConnectionTargetSpec spec,
            String decryptedPassword,
            AppProperties.ConnectionPool poolConfig
    ) {
        try {
            return new HikariDataSource(adapter.buildPoolConfig(spec, decryptedPassword, poolConfig));
        } catch (HikariPool.PoolInitializationException ex) {
            Throwable cause = ex.getCause();
            if (cause instanceof SQLException sqlEx) {
                throw new DatabaseConnectivityException(
                        JdbcMetadataHelper.sanitizeSqlException(spec.engine(), sqlEx)
                                + " Verify host, port, database/service name, SSL mode, and credentials."
                );
            }
            throw new DatabaseConnectivityException(
                    "Unable to initialize connection pool for " + spec.engine()
                            + " target. Verify host, port, database/service name, SSL mode, and credentials."
            );
        }
    }
}
