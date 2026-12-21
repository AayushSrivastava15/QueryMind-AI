package com.querymind.execution;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
class Phase7And8IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private SqlExecutionRepository executionRepository;

    @Autowired
    private SqlApprovalRepository approvalRepository;

    @Autowired
    private DatabaseConnectionRepository connectionRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ConnectionPoolManager poolManager;

    @MockitoBean
    private TokenVerifier tokenVerifier;

    @MockitoBean
    private SsrfEgressValidator ssrfEgressValidator;

    @MockitoBean
    private TargetDataSourceFactory targetDataSourceFactory;

    private JdbcDataSource sandboxDb;

    @BeforeEach
    void setUp() throws Exception {
        poolManager.shutdownAll();
        executionRepository.deleteAll();
        approvalRepository.deleteAll();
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

        sandboxDb = new JdbcDataSource();
        sandboxDb.setURL("jdbc:h2:mem:exec_sandbox;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        sandboxDb.setUser("exec_user");
        sandboxDb.setPassword("");

        try (Connection conn = sandboxDb.getConnection();
             Statement st = conn.createStatement()) {
            st.execute("DROP TABLE IF EXISTS invoices");
            st.execute("CREATE TABLE invoices (id INT PRIMARY KEY, customer VARCHAR(120), amount INT)");
            st.execute("INSERT INTO invoices VALUES (1, '=CMD|calc', 250)");
            st.execute("INSERT INTO invoices VALUES (2, 'Northwind', 500)");
            st.execute("INSERT INTO invoices VALUES (3, 'Contoso', 125)");
        }

        when(targetDataSourceFactory.createDataSource(any(), any(), anyString(), any()))
                .thenReturn(sandboxDb);
    }

    @Test
    void fullApprovalExecutionPaginationSafeExportReplayAndConfigDriftLifecycle() throws Exception {
        MvcResult meRes = mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andReturn();
        String wsId = objectMapper.readTree(meRes.getResponse().getContentAsString())
                .path("data").path("workspaces").get(0).path("id").asText();

        MvcResult connRes = mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "label": "Billing Sandbox",
                                  "engine": "POSTGRESQL",
                                  "host": "billing.example.com",
                                  "port": 5432,
                                  "databaseOrService": "billing",
                                  "sslMode": "VERIFY_FULL",
                                  "username": "ro_user",
                                  "password": "StrongPassword!1"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String connId = objectMapper.readTree(connRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // 1. Policy-denied SQL cannot even get an approval challenge
        mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sql\":\"DELETE FROM invoices\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("APPROVAL_CONFLICT"));

        // 2. Create approval challenge for SELECT
        MvcResult challengeRes = mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sql\":\"SELECT id, customer, amount FROM invoices ORDER BY id\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"))
                .andReturn();
        String approvalId = objectMapper.readTree(challengeRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // 3. Cannot execute BEFORE human approves
        mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals/" + approvalId + "/execute")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idempotencyKey\":\"idem-unapproved-1\"}"))
                .andExpect(status().isConflict());

        // 4. Cross-tenant Bob cannot approve Alice's challenge
        mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals/" + approvalId + "/decision")
                        .header("Authorization", "Bearer token-bob")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVE\"}"))
                .andExpect(status().isForbidden());

        // 5. Alice approves and executes
        mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals/" + approvalId + "/decision")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        MvcResult execRes = mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals/" + approvalId + "/execute")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idempotencyKey\":\"idem-exec-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outcome").value("SUCCEEDED"))
                .andExpect(jsonPath("$.data.rowCount").value(3))
                .andExpect(jsonPath("$.data.initialPage.rows.length()").value(3))
                .andReturn();
        JsonNode execJson = objectMapper.readTree(execRes.getResponse().getContentAsString());
        String executionId = execJson.path("data").path("executionId").asText();

        // 6. Replay attack on same approval is deterministically blocked
        mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals/" + approvalId + "/execute")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idempotencyKey\":\"idem-exec-replay\"}"))
                .andExpect(status().isConflict());

        // 7. Paginate/sort/filter over transient buffer & cross-tenant isolation
        mockMvc.perform(get("/api/v1/workspaces/" + wsId + "/results/" + executionId + "?sortBy=amount&sortDir=desc&pageSize=2")
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rows.length()").value(2))
                .andExpect(jsonPath("$.data.rows[0][1]").value("Northwind"));

        mockMvc.perform(get("/api/v1/workspaces/" + wsId + "/results/" + executionId)
                        .header("Authorization", "Bearer token-bob"))
                .andExpect(status().isForbidden());

        // 8. Export CSV neutralizes formula injection (=CMD|calc -> '=CMD|calc)
        mockMvc.perform(get("/api/v1/workspaces/" + wsId + "/results/" + executionId + "/export?format=csv")
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(content().string(containsString("'=CMD|calc")));

        // 9. Connection config drift invalidates open approvals
        MvcResult staleRes = mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sql\":\"SELECT id FROM invoices\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String staleApprovalId = objectMapper.readTree(staleRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        mockMvc.perform(put("/api/v1/workspaces/" + wsId + "/connections/" + connId)
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "label": "Billing Sandbox v2",
                                  "host": "billing.example.com",
                                  "port": 5432,
                                  "databaseOrService": "billing",
                                  "sslMode": "VERIFY_FULL",
                                  "username": "ro_user"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workspaces/" + wsId + "/connections/" + connId + "/approvals/" + staleApprovalId + "/decision")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVE\"}"))
                .andExpect(status().isConflict());

        // 10. Zero confidential row data leaked to audit events
        assertThat(auditEventRepository.findAll())
                .noneMatch(e -> e.getDetailsJson() != null && e.getDetailsJson().contains("Northwind"));
    }
}
