package com.querymind.integration;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.auth.TokenVerifier;
import com.querymind.auth.VerifiedTokenClaims;
import com.querymind.savedquery.SavedQueryRepository;
import com.querymind.user.UserRepository;
import com.querymind.workspace.WorkspaceRepository;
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
class PlatformIntegrationsTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private SavedQueryRepository savedQueryRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoBean
    private TokenVerifier tokenVerifier;

    @BeforeEach
    void setUp() {
        savedQueryRepository.deleteAll();
        workspaceRepository.deleteAll();
        userRepository.deleteAll();

        when(tokenVerifier.verifyIdToken(anyString())).thenAnswer(invocation -> {
            String token = invocation.getArgument(0);
            if ("token-a".equals(token)) {
                return new VerifiedTokenClaims("uid-a", "alice@example.com", "Alice", true);
            }
            if ("token-b".equals(token)) {
                return new VerifiedTokenClaims("uid-b", "bob@example.com", "Bob", true);
            }
            throw new IllegalArgumentException("Unexpected token: " + token);
        });
    }

    @Test
    void workspaceEnvironmentPersistsOnCreateAndUpdate() throws Exception {
        MvcResult createDefault = mockMvc.perform(post("/api/v1/workspaces")
                        .header("Authorization", "Bearer token-a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Default Env WS","aiModePreference":"QUERYMIND_API"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.environment").value("Development"))
                .andReturn();

        String wsId = objectMapper.readTree(createDefault.getResponse().getContentAsString())
                .path("data").path("id").asText();

        mockMvc.perform(put("/api/v1/workspaces/" + wsId)
                        .header("Authorization", "Bearer token-a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Prod Env WS","aiModePreference":"BYOK","environment":"Production"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.environment").value("Production"))
                .andExpect(jsonPath("$.data.aiModePreference").value("BYOK"));
    }

    @Test
    void savedQueriesCrudAndTenantIsolation() throws Exception {
        String wsA = createWorkspace("token-a", "Alice WS", "QUERYMIND_API", "Staging");
        String wsB = createWorkspace("token-b", "Bob WS", "QUERYMIND_API", "Development");

        MvcResult created = mockMvc.perform(post("/api/v1/saved-queries")
                        .header("Authorization", "Bearer token-a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "workspaceId":"%s",
                                  "name":"Active Users",
                                  "engine":"POSTGRESQL",
                                  "sql":"SELECT COUNT(*) FROM users"
                                }
                                """.formatted(wsA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.name").value("Active Users"))
                .andReturn();

        String queryId = objectMapper.readTree(created.getResponse().getContentAsString())
                .path("data").path("id").asText();

        mockMvc.perform(get("/api/v1/saved-queries")
                        .header("Authorization", "Bearer token-a")
                        .param("workspaceId", wsA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(queryId));

        // Cross-tenant isolation: Bob cannot read Alice's workspace queries, update, or delete
        mockMvc.perform(get("/api/v1/saved-queries")
                        .header("Authorization", "Bearer token-b")
                        .param("workspaceId", wsA))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/saved-queries/" + queryId)
                        .header("Authorization", "Bearer token-b")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "workspaceId":"%s",
                                  "name":"Hijacked",
                                  "engine":"POSTGRESQL",
                                  "sql":"SELECT 1"
                                }
                                """.formatted(wsB)))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/saved-queries/" + queryId)
                        .header("Authorization", "Bearer token-b"))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/v1/saved-queries/" + queryId)
                        .header("Authorization", "Bearer token-a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "workspaceId":"%s",
                                  "name":"Active Users v2",
                                  "engine":"ORACLE",
                                  "sql":"SELECT COUNT(*) FROM users"
                                }
                                """.formatted(wsA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Active Users v2"))
                .andExpect(jsonPath("$.data.engine").value("ORACLE"));

        mockMvc.perform(delete("/api/v1/saved-queries/" + queryId)
                        .header("Authorization", "Bearer token-a"))
                .andExpect(status().isOk());
    }

    @Test
    void usageSummaryAndUnifiedAuditEventsAreTenantScoped() throws Exception {
        String wsA = createWorkspace("token-a", "Alice Analytics", "QUERYMIND_API", "Development");
        createWorkspace("token-b", "Bob Secret", "BYOK", "Production");

        mockMvc.perform(post("/api/v1/saved-queries")
                        .header("Authorization", "Bearer token-a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "workspaceId":"%s",
                                  "name":"Daily Orders",
                                  "engine":"POSTGRESQL",
                                  "sql":"SELECT * FROM orders LIMIT 10"
                                }
                                """.formatted(wsA)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/usage/summary")
                        .header("Authorization", "Bearer token-a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.managedApiConfigured").value(true))
                .andExpect(jsonPath("$.data.managedTrialLimit").value(50))
                .andExpect(jsonPath("$.data.managedCreditsRemaining").value(50))
                // Includes the auto-provisioned Default Workspace + Alice Analytics
                .andExpect(jsonPath("$.data.managedWorkspaces").value(2))
                .andExpect(jsonPath("$.data.byokWorkspaces").value(0));

        mockMvc.perform(get("/api/v1/audit-events")
                        .header("Authorization", "Bearer token-a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].eventType", hasItem("WORKSPACE_CREATED")))
                .andExpect(jsonPath("$.data[*].eventType", hasItem("SAVED_QUERY_CREATED")))
                .andExpect(jsonPath("$.data[*].connectionLabel", not(hasItem("Bob Secret"))));
    }

    private String createWorkspace(String token, String name, String mode, String env) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/workspaces")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","aiModePreference":"%s","environment":"%s"}
                                """.formatted(name, mode, env)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.path("data").path("id").asText();
    }
}
