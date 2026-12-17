package com.querymind.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.audit.AuditEventEntity;
import com.querymind.audit.AuditEventRepository;
import com.querymind.auth.TokenVerifier;
import com.querymind.auth.VerifiedTokenClaims;
import com.querymind.user.UserRepository;
import java.util.List;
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
class WorkspaceControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @MockitoBean
    private TokenVerifier tokenVerifier;

    @BeforeEach
    void setUp() {
        auditEventRepository.deleteAll();
        workspaceRepository.deleteAll();
        userRepository.deleteAll();

        when(tokenVerifier.verifyIdToken("token-alice"))
                .thenReturn(new VerifiedTokenClaims("uid-alice", "alice@example.com", "Alice", true));
        when(tokenVerifier.verifyIdToken("token-bob"))
                .thenReturn(new VerifiedTokenClaims("uid-bob", "bob@example.com", "Bob", true));
    }

    @Test
    void ownerCanCreateListGetUpdateAndDeleteWorkspaceWithRetainedAuditLogs() throws Exception {
        MvcResult createResult = mockMvc.perform(post("/api/v1/workspaces")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Analytics\",\"aiModePreference\":\"BYOK\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.name").value("Analytics"))
                .andExpect(jsonPath("$.data.aiModePreference").value("BYOK"))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        String workspaceId = createdJson.get("data").get("id").asText();

        mockMvc.perform(get("/api/v1/workspaces")
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(workspaceId));

        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId)
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Analytics Prod\",\"aiModePreference\":\"QUERYMIND_API\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Analytics Prod"))
                .andExpect(jsonPath("$.data.aiModePreference").value("QUERYMIND_API"));

        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId)
                        .header("Authorization", "Bearer token-alice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        assertThat(workspaceRepository.findById(workspaceId)).isEmpty();
        List<AuditEventEntity> retained = auditEventRepository.findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        assertThat(retained)
                .extracting(AuditEventEntity::getEventType)
                .containsExactlyInAnyOrder("WORKSPACE_CREATED", "WORKSPACE_UPDATED", "WORKSPACE_DELETED");
    }

    @Test
    void invalidWorkspacePayloadReturns400ValidationError() throws Exception {
        mockMvc.perform(post("/api/v1/workspaces")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"   \",\"aiModePreference\":\"INVALID_MODE\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
    }

    @Test
    void crossTenantWorkspaceAccessReturns403AndPersistsDeniedAuditEvent() throws Exception {
        MvcResult createResult = mockMvc.perform(post("/api/v1/workspaces")
                        .header("Authorization", "Bearer token-alice")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Alice Secret\",\"aiModePreference\":\"QUERYMIND_API\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        String aliceWorkspaceId = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .get("data").get("id").asText();

        mockMvc.perform(get("/api/v1/workspaces/" + aliceWorkspaceId)
                        .header("Authorization", "Bearer token-bob"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        mockMvc.perform(put("/api/v1/workspaces/" + aliceWorkspaceId)
                        .header("Authorization", "Bearer token-bob")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Hijacked\",\"aiModePreference\":\"BYOK\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        mockMvc.perform(delete("/api/v1/workspaces/" + aliceWorkspaceId)
                        .header("Authorization", "Bearer token-bob"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        List<AuditEventEntity> events = auditEventRepository.findAllByWorkspaceIdOrderByCreatedAtDesc(aliceWorkspaceId);
        long deniedCount = events.stream()
                .filter(e -> "WORKSPACE_ACCESS_DENIED".equals(e.getEventType()) && "DENIED".equals(e.getOutcome()))
                .count();
        assertThat(deniedCount).isEqualTo(3);
    }
}
