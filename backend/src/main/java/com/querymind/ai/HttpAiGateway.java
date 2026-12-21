package com.querymind.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.common.config.AppProperties;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * HTTP AI Provider Adapter supporting OpenAI-compatible and Gemini REST endpoints
 * with strict Mode A (QueryMind API) vs Mode B (BYOK) isolation (Components 7 & 8, ADR-002).
 */
@Component
public class HttpAiGateway implements AiGateway {

    private static final String DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    private static final String DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public HttpAiGateway(AppProperties appProperties, ObjectMapper objectMapper) {
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
        Duration timeout = Duration.ofMillis(appProperties.ai().timeoutMs());
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(timeout)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(timeout);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    @Override
    public AiSqlCandidate generateSqlCandidate(AiGenerationRequest request) {
        ResolvedEndpoint endpoint = resolveEndpoint(request);
        String rawModelJson = "GEMINI".equals(endpoint.providerType())
                ? invokeGemini(endpoint, request)
                : invokeOpenAiCompatible(endpoint, request);
        return parseCandidateJson(rawModelJson);
    }

    private ResolvedEndpoint resolveEndpoint(AiGenerationRequest request) {
        boolean isByok = "BYOK".equalsIgnoreCase(request.aiMode());
        if (isByok) {
            if (!StringUtils.hasText(request.byokApiKey())) {
                throw new AiProviderException(
                        "BYOK_CREDENTIALS_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "Workspace is configured for BYOK mode, but no BYOK API key was supplied."
                );
            }
            String provider = StringUtils.hasText(request.byokProviderType())
                    ? request.byokProviderType().trim().toUpperCase(Locale.ROOT)
                    : "OPENAI_COMPATIBLE";
            String defaultBase = "GEMINI".equals(provider) ? DEFAULT_GEMINI_BASE_URL : DEFAULT_OPENAI_BASE_URL;
            String baseUrl = StringUtils.hasText(request.byokBaseUrl())
                    ? request.byokBaseUrl().trim()
                    : defaultBase;
            String model = StringUtils.hasText(request.byokModel())
                    ? request.byokModel().trim()
                    : appProperties.ai().defaultModel();
            if (!StringUtils.hasText(model)) {
                throw new AiProviderException(
                        "AI_MODEL_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "A target model identifier is required for BYOK inference."
                );
            }
            return new ResolvedEndpoint(provider, trimTrailingSlash(baseUrl), request.byokApiKey().trim(), model);
        }

        // Mode A: QueryMind API (never silently fall back if unconfigured)
        AppProperties.Ai cfg = appProperties.ai();
        if (!StringUtils.hasText(cfg.apiKey()) || !StringUtils.hasText(cfg.defaultModel())) {
            throw new AiProviderException(
                    "AI_PROVIDER_UNCONFIGURED",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "QueryMind managed AI provider is not configured on this server. Configure QUERYMIND_AI_* or use BYOK mode."
            );
        }
        String provider = cfg.providerType().trim().toUpperCase(Locale.ROOT);
        String defaultBase = "GEMINI".equals(provider) ? DEFAULT_GEMINI_BASE_URL : DEFAULT_OPENAI_BASE_URL;
        String baseUrl = StringUtils.hasText(cfg.baseUrl()) ? trimTrailingSlash(cfg.baseUrl().trim()) : defaultBase;
        return new ResolvedEndpoint(provider, baseUrl, cfg.apiKey().trim(), cfg.defaultModel().trim());
    }

    private String invokeOpenAiCompatible(ResolvedEndpoint endpoint, AiGenerationRequest request) {
        Map<String, Object> body = Map.of(
                "model", endpoint.model(),
                "temperature", 0.0,
                "messages", List.of(
                        Map.of("role", "system", "content", request.systemPrompt()),
                        Map.of("role", "user", "content", request.userPrompt())
                )
        );
        try {
            String responseBody = restClient.post()
                    .uri(endpoint.baseUrl() + "/chat/completions")
                    .header("Authorization", "Bearer " + endpoint.apiKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
            if (contentNode.isMissingNode() || !StringUtils.hasText(contentNode.asText())) {
                throw new AiProviderException("INVALID_AI_OUTPUT", HttpStatus.BAD_GATEWAY, "AI provider returned an empty completion.");
            }
            return contentNode.asText();
        } catch (RestClientResponseException ex) {
            throw mapHttpFailure(ex);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiProviderException("AI_PROVIDER_UNAVAILABLE", HttpStatus.BAD_GATEWAY, "Failed to reach AI provider endpoint.");
        }
    }

    private String invokeGemini(ResolvedEndpoint endpoint, AiGenerationRequest request) {
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", request.systemPrompt()))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", request.userPrompt())))),
                "generationConfig", Map.of(
                        "temperature", 0.0,
                        "responseMimeType", "application/json"
                )
        );
        try {
            String responseBody = restClient.post()
                    .uri(endpoint.baseUrl() + "/models/" + endpoint.model() + ":generateContent")
                    .header("x-goog-api-key", endpoint.apiKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode textNode = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");
            if (textNode.isMissingNode() || !StringUtils.hasText(textNode.asText())) {
                throw new AiProviderException("INVALID_AI_OUTPUT", HttpStatus.BAD_GATEWAY, "Gemini provider returned an empty candidate.");
            }
            return textNode.asText();
        } catch (RestClientResponseException ex) {
            throw mapHttpFailure(ex);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiProviderException("AI_PROVIDER_UNAVAILABLE", HttpStatus.BAD_GATEWAY, "Failed to reach Gemini provider endpoint.");
        }
    }

    AiSqlCandidate parseCandidateJson(String rawText) {
        String cleaned = stripMarkdownCodeFences(rawText);
        try {
            JsonNode node = objectMapper.readTree(cleaned);
            boolean needsClarification = node.path("needsClarification").asBoolean(false);
            List<String> questions = new ArrayList<>();
            JsonNode qArray = node.path("clarificationQuestions");
            if (qArray.isArray()) {
                for (JsonNode q : qArray) {
                    if (StringUtils.hasText(q.asText())) {
                        questions.add(q.asText().trim());
                    }
                }
            }
            String sql = node.path("sql").isNull() ? null : node.path("sql").asText(null);
            String explanation = node.path("explanation").isNull() ? null : node.path("explanation").asText(null);

            if (needsClarification) {
                if (questions.isEmpty()) {
                    questions.add("Could you clarify which table, filter, or metric you would like to query?");
                }
                return new AiSqlCandidate(true, questions, null, explanation);
            }

            if (!StringUtils.hasText(sql)) {
                throw new AiProviderException(
                        "INVALID_AI_OUTPUT",
                        HttpStatus.BAD_GATEWAY,
                        "AI provider response contained neither a SQL candidate nor clarification questions."
                );
            }
            return new AiSqlCandidate(false, List.of(), sql.trim(), StringUtils.hasText(explanation) ? explanation.trim() : "");
        } catch (AiProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiProviderException(
                    "INVALID_AI_OUTPUT",
                    HttpStatus.BAD_GATEWAY,
                    "AI provider returned malformed structured output."
            );
        }
    }

    private AiProviderException mapHttpFailure(RestClientResponseException ex) {
        int code = ex.getStatusCode().value();
        if (code == 401 || code == 403) {
            return new AiProviderException(
                    "AI_PROVIDER_AUTH_FAILED",
                    HttpStatus.BAD_GATEWAY,
                    "AI provider rejected the configured API credentials."
            );
        }
        if (code == 429) {
            return new AiProviderException(
                    "AI_PROVIDER_RATE_LIMITED",
                    HttpStatus.TOO_MANY_REQUESTS,
                    "AI provider rate limit or quota reached. Please wait and retry."
            );
        }
        return new AiProviderException(
                "AI_PROVIDER_ERROR",
                HttpStatus.BAD_GATEWAY,
                "AI provider request failed with upstream HTTP status " + code + "."
        );
    }

    private String stripMarkdownCodeFences(String text) {
        if (text == null) {
            return "";
        }
        String trimmed = text.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline != -1) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
        }
        return trimmed.trim();
    }

    private String trimTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private record ResolvedEndpoint(String providerType, String baseUrl, String apiKey, String model) {
    }
}
