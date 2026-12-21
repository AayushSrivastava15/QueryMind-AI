package com.querymind.connection;

import com.querymind.common.config.AppProperties;
import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.springframework.stereotype.Component;

/**
 * Factory creating isolated physical DataSources for target databases.
 */
@Component
public class TargetDataSourceFactory {

    public DataSource createDataSource(
            DatabaseAdapter adapter,
            ConnectionTargetSpec spec,
            String decryptedPassword,
            AppProperties.ConnectionPool poolConfig
    ) {
        return new HikariDataSource(adapter.buildPoolConfig(spec, decryptedPassword, poolConfig));
    }
}
