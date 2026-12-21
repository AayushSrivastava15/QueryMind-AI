package com.querymind.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.common.api.ApiResponse;
import com.querymind.common.config.CorrelationAndSecurityHeadersFilter;
import jakarta.servlet.http.HttpServletRequest;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

/**
 * Discovers locally running OpenAI-compatible AI model servers (Ollama & LM Studio)
 * strictly on fixed loopback addresses (zero SSRF risk).
 */
@RestController
@RequestMapping("/api/v1/local-ai")
public class LocalAiController {

    private static final String OLLAMA_TAGS_URL = "http://127.0.0.1:11434/api/tags";
    private static final String OLLAMA_OPENAI_BASE = "http://127.0.0.1:11434/v1";
    private static final String LMSTUDIO_MODELS_URL = "http://127.0.0.1:1234/v1/models";
    private static final String LMSTUDIO_OPENAI_BASE = "http://127.0.0.1:1234/v1";

    private final ObjectMapper objectMapper;
    private final RestClient probeClient;

    public LocalAiController(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        Duration timeout = Duration.ofMillis(1200);
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(timeout)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(timeout);
        this.probeClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    @GetMapping("/discover")
    public ResponseEntity<ApiResponse<List<LocalRuntimeStatus>>> discover(HttpServletRequest request) {
        List<LocalRuntimeStatus> runtimes = List.of(
                probeOllama(),
                probeLmStudio()
        );
        return ResponseEntity.ok(ApiResponse.ok(runtimes, traceId(request)));
    }

    private LocalRuntimeStatus probeOllama() {
        try {
            String raw = probeClient.get()
                    .uri(OLLAMA_TAGS_URL)
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(raw);
            List<String> models = new ArrayList<>();
            JsonNode arr = root.path("models");
            if (arr.isArray()) {
                for (JsonNode item : arr) {
                    String name = item.path("name").asText("").trim();
                    if (!name.isEmpty()) {
                        models.add(name);
                    }
                }
            }
            return new LocalRuntimeStatus("ollama", "Ollama", OLLAMA_OPENAI_BASE, true, models);
        } catch (Exception ex) {
            return new LocalRuntimeStatus("ollama", "Ollama", OLLAMA_OPENAI_BASE, false, List.of());
        }
    }

    private LocalRuntimeStatus probeLmStudio() {
        try {
            String raw = probeClient.get()
                    .uri(LMSTUDIO_MODELS_URL)
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(raw);
            List<String> models = new ArrayList<>();
            JsonNode arr = root.path("data");
            if (arr.isArray()) {
                for (JsonNode item : arr) {
                    String id = item.path("id").asText("").trim();
                    if (!id.isEmpty()) {
                        models.add(id);
                    }
                }
            }
            return new LocalRuntimeStatus("lmstudio", "LM Studio", LMSTUDIO_OPENAI_BASE, true, models);
        } catch (Exception ex) {
            return new LocalRuntimeStatus("lmstudio", "LM Studio", LMSTUDIO_OPENAI_BASE, false, List.of());
        }
    }

    private String traceId(HttpServletRequest request) {
        Object attr = request.getAttribute(CorrelationAndSecurityHeadersFilter.TRACE_ID_ATTRIBUTE);
        return attr != null ? attr.toString() : "unknown";
    }

    public record LocalRuntimeStatus(
            String id,
            String name,
            String baseUrl,
            boolean running,
            List<String> models
    ) {
    }
}
