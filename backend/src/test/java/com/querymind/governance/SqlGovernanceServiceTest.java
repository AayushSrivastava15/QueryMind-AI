package com.querymind.governance;

import static org.assertj.core.api.Assertions.assertThat;

import com.querymind.common.config.AppProperties;
import com.querymind.connection.DatabaseEngine;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SqlGovernanceServiceTest {

    private SqlGovernanceService governanceService;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties(
                "test", "0.1.0", null, null, null, null, null, null, null,
                new AppProperties.Governance(500)
        );
        governanceService = new SqlGovernanceService(props);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "SELECT * FROM orders; DROP TABLE orders",
            "SELECT 1; SELECT 2",
            "DROP TABLE customers",
            "ALTER TABLE customers ADD COLUMN is_admin BOOLEAN",
            "TRUNCATE TABLE audit_logs",
            "CREATE TABLE backdoor (id INT)",
            "GRANT ALL ON customers TO public",
            "MERGE INTO customers c USING staging s ON (c.id = s.id) WHEN MATCHED THEN UPDATE SET c.name = s.name",
            "BEGIN DBMS_OUTPUT.PUT_LINE('x'); END",
            "DO $$ BEGIN PERFORM 1; END $$",
            "WITH d AS (DELETE FROM orders WHERE id = 10 RETURNING *) SELECT * FROM d",
            "SELECT * INTO orders_copy FROM orders",
            "SELECT * FROM orders WHERE id = 1 FOR UPDATE",
            "SELECT pg_sleep(10)",
            "SELECT * FROM users WHERE id = (SELECT pg_read_file('/etc/passwd'))",
            "SELECT UTL_HTTP.REQUEST('http://169.254.169.254') FROM DUAL",
            "SELECT * FROM pg_shadow",
            "SELECT * FROM dba_users",
            "SELECT * FROM sys.user$",
            "UPDATE orders SET status = 'CANCELLED'",
            "DELETE FROM orders",
            "DELETE FROM orders WHERE 1 = 1",
            "UPDATE orders SET amount = 0 WHERE id = 42 OR 'a' = 'a'",
            "SELECT FROM WHERE ???"
    })
    void adversarialAndProhibitedSqlStatementsAreBlocked100Percent(String maliciousSql) {
        SqlGovernanceResult pgResult = governanceService.evaluate(maliciousSql, DatabaseEngine.POSTGRESQL, null);
        assertThat(pgResult.valid()).as("PG should block: %s", maliciousSql).isFalse();
        assertThat(pgResult.decision()).isEqualTo(PolicyDecisionType.DENY);
        assertThat(pgResult.violationCode()).isNotBlank();
    }

    @Test
    void allowsValidOracleSelectWithAlternativeQuotingAndFetchFirst() {
        String oracleSql = """
                SELECT c.customer_id, c.name, q'[ Region; North 'East' ]' AS tag
                FROM customers c
                JOIN orders o ON o.customer_id = c.customer_id
                WHERE o.status = 'COMPLETED'
                FETCH FIRST 20 ROWS ONLY;
                """;
        SqlGovernanceResult result = governanceService.evaluate(oracleSql, DatabaseEngine.ORACLE, null);
        assertThat(result.valid()).isTrue();
        assertThat(result.decision()).isEqualTo(PolicyDecisionType.ALLOW);
        assertThat(result.operationType()).isEqualTo(SqlOperationType.SELECT);
        assertThat(result.referencedTables()).containsExactlyInAnyOrder("customers", "orders");
        assertThat(result.astHash()).hasSize(64);
    }

    @Test
    void allowsValidPostgresReadOnlyCteWithDollarQuotedLiteralContainingSemicolon() {
        String pgSql = """
                WITH regional_totals AS (
                    SELECT customer_id, SUM(total_amount) AS spend
                    FROM orders
                    WHERE note <> $$note;with;semicolons$$
                    GROUP BY customer_id
                )
                SELECT c.email, r.spend
                FROM customers c
                JOIN regional_totals r ON r.customer_id = c.id
                ORDER BY r.spend DESC
                LIMIT 25
                """;
        SqlGovernanceResult result = governanceService.evaluate(pgSql, DatabaseEngine.POSTGRESQL, null);
        assertThat(result.valid()).isTrue();
        assertThat(result.decision()).isEqualTo(PolicyDecisionType.ALLOW);
        assertThat(result.referencedTables()).containsExactlyInAnyOrder("orders", "customers");
    }

    @Test
    void allowsScopedDmlWithMandatoryApprovalWarning() {
        SqlGovernanceResult updateRes = governanceService.evaluate(
                "UPDATE orders SET status = 'SHIPPED' WHERE id = 1042 AND customer_id = 9",
                DatabaseEngine.POSTGRESQL,
                null
        );
        assertThat(updateRes.valid()).isTrue();
        assertThat(updateRes.decision()).isEqualTo(PolicyDecisionType.ALLOW_WITH_WARNING);
        assertThat(updateRes.operationType()).isEqualTo(SqlOperationType.UPDATE);
    }
}
