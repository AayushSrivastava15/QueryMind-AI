package com.querymind.query;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.ai.AiGateway;
import com.querymind.ai.AiSqlCandidate;
import com.querymind.audit.AuditEventEntity;
import com.querymind.audit.AuditEventRepository;
import com.querymind.auth.TokenVerifier;
import com.querymind.auth.VerifiedTokenClaims;
import com.querymind.connection.ConnectionPoolManager;
import com.querymind.connection.DatabaseConnectionRepository;
import com.querymind.connection.SsrfEgressValidator;
import com.querymind.connection.TargetDataSourceFactory;
import com.querymind.user.UserRepository;
import com.querymind.workspace.WorkspaceRepository;
import java.sql.Connection;
import java.sql.Statement;
import java.util.List;
import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class Phase3To6IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private DatabaseConnectionRepository connectionRepository;

    @Autowired
    private QuerySessionRepository sessionRepository;

    @Autowired
    private GeneratedQueryRepository generatedQueryRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Autowired
    private ConnectionPoolManager poolManager;

    @MockitoBean
    private TokenVerifier tokenVerifier;

    @MockitoBean
    private SsrfEgressValidator ssrfEgressValidator;

    @MockitoBean
    private TargetDataSourceFactory targetDataSourceFactory;

    @MockitoBean
    private AiGateway aiGateway;

    private JdbcDataSource sandboxTargetDb;

    @BeforeEach
    void setUp() throws Exception {
        poolManager.shutdownAll();
        generatedQueryRepository.deleteAll();
        sessionRepository.deleteAll();
        connectionRepository.deleteAll();
        auditEventRepository.deleteAll();
        workspaceRepository.deleteAll();
        userRepository.deleteAll();

        when(tokenVerifier.verifyIdToken("token-alice"))
                .thenReturn(new VerifiedTokenClaims("uid-alice", "alice@example.com", "Alice", true));
        when(tokenVerifier.verifyIdToken("token-bob"))
                .thenReturn(new VerifiedTokenClaims("uid-bob", "bob@example.com", "Bob", true));

        when(ssrfEgressValidator.validateAndResolve(anyString(), anyInt()))
                .thenAnswer(inv -> new SsrfEgressValidator.ResolvedTarget(
                        inv.getArgument(0), "93.184.216.34", inv.getArgument(1)
                ));

        sandboxTargetDb = new JdbcDataSource();
        sandboxTargetDb.setURL("jdbc:h2:mem:customer_sandbox;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        sandboxTargetDb.setUser("sandbox_ro");
        sandboxTargetDb.setPassword("");

        try (Connection conn = sandboxTargetDb.getConnection();
             Statement st = conn.createStatement()) {
            st.execute("DROP TABLE IF EXISTS orders");
            st.execute("DROP TABLE IF EXISTS customers");
            st.execute("CREATE SCHEMA IF NOT EXISTS sales");
            st.execute("""
                    CREATE TABLE sales.customers (
                        id INT PRIMARY KEY,
                        email VARCHAR(200) NOT NULL,
                        region VARCHAR(60) NOT NULL
                    )
                    """);
            st.execute("""
                    CREATE TABLE sales.orders (
                        id INT PRIMARY KEY,
                        customer_id INT NOT NULL,
                        total_amount DECIMAL(12,2) NOT NULL,
                        status VARCHAR(30) NOT NULL,
                        CONSTRAINT fk_ord_cust FOREIGN KEY (customer_id) REFERENCES sales.customers(id)
                    )
                    """);
        }

        when(targetDataSourceFactory.createDataSource(any(), any(), anyString(), any()))
                .thenReturn(sandboxTargetDb);
    }

    @Test
    void fullPhase3To6FlowEnforcesIsolationIntrospectsSchemaGeneratesAndGovernsSql() throws Exception {
        // 1. Bootstrap Alice's workspace
        MvcResult meRes = mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andReturn();
        String workspaceId = objectMapper.readTree(meRes.getResponse().getContentAsString())
                .path("data").path("workspaces").get(0).path("id").asText();

        // 2. Create two connections (verify password never leaks in API response)
        String createConnJson = """
                {
                  "label": "Sales Analytics PG",
                  "engine": "POSTGRESQL",
                  "host": "pg.analytics.example",
                  "port": 5432,
                  "databaseOrService": "analytics",
                  "sslMode": "VERIFY_FULL",
                  "defaultSchema": "SALES",
                  "username": "readonly_analyst",
                  "password": "UltraSecretDbPassword!99"
                }
                """;
        MvcResult conn1Res = mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createConnJson))
                .andExpect(status().isCreated())
                .andExpect(content().string(not(containsString("UltraSecretDbPassword"))))
                .andExpect(jsonPath("$.data.label").value("Sales Analytics PG"))
                .andReturn();
        String conn1Id = objectMapper.readTree(conn1Res.getResponse().getContentAsString())
                .path("data").path("id").asText();

        MvcResult conn2Res = mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createConnJson.replace("Sales Analytics PG", "Secondary PG")))
                .andExpect(status().isCreated())
                .andReturn();
        String conn2Id = objectMapper.readTree(conn2Res.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // 3. Cross-tenant Bob is denied 403 on Alice's connection and schema
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/schema")
                        .header("Authorization", "Bearer token-bob"))
                .andExpect(status().isForbidden());

        // 4. Introspect target schema (Phase 4)
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/schema")
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables.length()").value(2));

        assertThat(poolManager.hasActivePool(conn1Id)).isTrue();

        // 5. Create Query Session bound to conn1 (Phase 5)
        MvcResult sessionRes = mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/sessions")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Q4 Revenue Analysis\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String sessionId = objectMapper.readTree(sessionRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // 5b. Greeting prompt -> fast-path conversational reply, no SQL, no LLM call
        clearInvocations(aiGateway);
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/sessions/" + sessionId + "/queries")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"hi\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.needsClarification").value(false))
                .andExpect(jsonPath("$.data.candidateSql").doesNotExist())
                .andExpect(jsonPath("$.data.governance").doesNotExist())
                .andExpect(jsonPath("$.data.explanation").value(containsString("POSTGRESQL")));
        verify(aiGateway, never()).generateSqlCandidate(any());

        // 5c. Non-SQL / DDL decline from model (sql=null, needsClarification=false) -> no NPE
        when(aiGateway.generateSqlCandidate(any())).thenReturn(new AiSqlCandidate(
                false,
                List.of(),
                null,
                "Only single-statement SELECT, INSERT, UPDATE, and DELETE queries are supported."
        ));
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/sessions/" + sessionId + "/queries")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"DROP TABLE customers\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.needsClarification").value(false))
                .andExpect(jsonPath("$.data.candidateSql").doesNotExist())
                .andExpect(jsonPath("$.data.governance").doesNotExist())
                .andExpect(jsonPath("$.data.explanation").value(containsString("SELECT, INSERT, UPDATE, and DELETE")));

        // 6. Generate valid SELECT -> verified by Phase 6 AST policy engine
        when(aiGateway.generateSqlCandidate(any())).thenReturn(new AiSqlCandidate(
                false,
                List.of(),
                "SELECT c.region, SUM(o.total_amount) AS revenue FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.region LIMIT 10",
                "Aggregates total order revenue grouped by customer region."
        ));

        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/sessions/" + sessionId + "/queries")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"Show total revenue by customer region\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.needsClarification").value(false))
                .andExpect(jsonPath("$.data.governance.valid").value(true))
                .andExpect(jsonPath("$.data.governance.decision").value("ALLOW"))
                .andExpect(jsonPath("$.data.governance.operationType").value("SELECT"))
                .andExpect(jsonPath("$.data.governance.astHash").isNotEmpty());

        // 7. Ambiguous prompt -> returns clarification questions without SQL
        when(aiGateway.generateSqlCandidate(any())).thenReturn(new AiSqlCandidate(
                true,
                List.of("Do you mean gross order total or completed orders only?"),
                null,
                null
        ));

        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/sessions/" + sessionId + "/queries")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"Show top numbers\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.needsClarification").value(true))
                .andExpect(jsonPath("$.data.clarificationQuestions.length()").value(1));

        // 8. Unsafe AI output (DELETE without WHERE) -> deterministically DENIED by C11/C12
        when(aiGateway.generateSqlCandidate(any())).thenReturn(new AiSqlCandidate(
                false,
                List.of(),
                "DELETE FROM orders",
                "Deletes all orders."
        ));

        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id + "/sessions/" + sessionId + "/queries")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"Remove old orders\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.governance.valid").value(false))
                .andExpect(jsonPath("$.data.governance.decision").value("DENY"))
                .andExpect(jsonPath("$.data.governance.violationCode").value("MISSING_WHERE_CLAUSE"));

        // 9. Single-connection session isolation: cannot reuse conn1's session under conn2!
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/connections/" + conn2Id + "/sessions/" + sessionId + "/queries")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"Try cross-connection reuse\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("SESSION_CONNECTION_MISMATCH"));

        // 10. Deleting conn1 evicts its pool and preserves audit trail
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId + "/connections/" + conn1Id)
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk());

        assertThat(poolManager.hasActivePool(conn1Id)).isFalse();
        List<AuditEventEntity> audits = auditEventRepository.findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        assertThat(audits)
                .extracting(AuditEventEntity::getEventType)
                .contains(
                        "CONNECTION_CREATED",
                        "SCHEMA_INTROSPECTED",
                        "QUERY_SESSION_CREATED",
                        "CONVERSATIONAL_RESPONSE",
                        "SQL_CANDIDATE_GENERATED",
                        "SQL_CLARIFICATION_REQUESTED",
                        "SQL_CANDIDATE_POLICY_DENIED",
                        "CONNECTION_DELETED"
                );
    }
}
