package com.querymind.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.ai.stream.JsonStreamFieldExtractor;
import com.querymind.common.config.AppProperties;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CancellationException;
import java.util.function.BiConsumer;
import java.util.function.BooleanSupplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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

    private static final Logger log = LoggerFactory.getLogger(HttpAiGateway.class);
    private static final String DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    private static final String DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
    private static final Duration LOCAL_AI_READ_TIMEOUT = Duration.ofSeconds(120);

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final RestClient localRestClient;
    private final HttpClient streamingHttpClient;
    private final HttpClient localStreamingHttpClient;

    public HttpAiGateway(AppProperties appProperties, ObjectMapper objectMapper) {
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
        Duration timeout = Duration.ofMillis(appProperties.ai().timeoutMs());
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(timeout)
                .build();
        this.streamingHttpClient = httpClient;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(timeout);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();

        // Local AI servers (Ollama / LM Studio) use HTTP/1.1 cleanly and need longer read
        // timeouts for cold-loading 7B+ models into memory on the first prompt.
        HttpClient localHttpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        this.localStreamingHttpClient = localHttpClient;
        JdkClientHttpRequestFactory localFactory = new JdkClientHttpRequestFactory(localHttpClient);
        localFactory.setReadTimeout(LOCAL_AI_READ_TIMEOUT);
        this.localRestClient = RestClient.builder()
                .requestFactory(localFactory)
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

    @Override
    public AiSqlCandidate streamSqlCandidate(
            AiGenerationRequest request,
            BiConsumer<String, String> onFieldDelta,
            BooleanSupplier cancelled
    ) {
        ResolvedEndpoint endpoint = resolveEndpoint(request);
        BiConsumer<String, String> safeDelta = onFieldDelta != null ? onFieldDelta : (f, d) -> {};
        BooleanSupplier isCancelled = cancelled != null ? cancelled : () -> false;

        String rawModelJson = "GEMINI".equals(endpoint.providerType())
                ? streamGemini(endpoint, request, safeDelta, isCancelled)
                : streamOpenAiCompatible(endpoint, request, safeDelta, isCancelled);
        return parseCandidateJson(rawModelJson);
    }

    private String streamOpenAiCompatible(
            ResolvedEndpoint endpoint,
            AiGenerationRequest request,
            BiConsumer<String, String> onFieldDelta,
            BooleanSupplier cancelled
    ) {
        boolean isLocal = "LOCAL_OPENAI".equals(endpoint.providerType());
        HttpClient client = isLocal ? localStreamingHttpClient : streamingHttpClient;
        Duration requestTimeout = isLocal ? LOCAL_AI_READ_TIMEOUT : Duration.ofMillis(appProperties.ai().timeoutMs());

        Map<String, Object> body = Map.of(
                "model", endpoint.model(),
                "temperature", 0.0,
                "stream", true,
                "messages", List.of(
                        Map.of("role", "system", "content", request.systemPrompt()),
                        Map.of("role", "user", "content", request.userPrompt())
                )
        );
        try {
            String jsonBody = objectMapper.writeValueAsString(body);
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint.baseUrl() + "/chat/completions"))
                    .timeout(requestTimeout)
                    .header("Content-Type", "application/json")
                    .header("Accept", "text/event-stream")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8));
            if (StringUtils.hasText(endpoint.apiKey())) {
                reqBuilder.header("Authorization", "Bearer " + endpoint.apiKey());
            }

            HttpResponse<InputStream> response = client.send(
                    reqBuilder.build(),
                    HttpResponse.BodyHandlers.ofInputStream()
            );

            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                try (InputStream err = response.body()) {
                    err.readAllBytes();
                }
                throw mapStatusFailure(status);
            }

            StringBuilder fullContent = new StringBuilder();
            JsonStreamFieldExtractor extractor = new JsonStreamFieldExtractor(onFieldDelta);

            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (cancelled.getAsBoolean()) {
                        throw new CancellationException("AI generation cancelled by user.");
                    }
                    String trimmed = line.trim();
                    if (!trimmed.startsWith("data:")) {
                        continue;
                    }
                    String payload = trimmed.substring(5).trim();
                    if (payload.isEmpty() || "[DONE]".equals(payload)) {
                        if ("[DONE]".equals(payload)) {
                            break;
                        }
                        continue;
                    }
                    JsonNode chunk = objectMapper.readTree(payload);
                    JsonNode deltaNode = chunk.path("choices").path(0).path("delta").path("content");
                    if (!deltaNode.isMissingNode() && !deltaNode.isNull()) {
                        String piece = deltaNode.asText("");
                        if (!piece.isEmpty()) {
                            fullContent.append(piece);
                            extractor.accept(piece);
                        }
                    } else {
                        // Some OpenAI-compatible proxies send full message content in non-delta chunks.
                        JsonNode msgNode = chunk.path("choices").path(0).path("message").path("content");
                        if (!msgNode.isMissingNode() && !msgNode.isNull()) {
                            String piece = msgNode.asText("");
                            if (!piece.isEmpty()) {
                                fullContent.append(piece);
                                extractor.accept(piece);
                            }
                        }
                    }
                }
            }

            if (cancelled.getAsBoolean()) {
                throw new CancellationException("AI generation cancelled by user.");
            }
            if (!StringUtils.hasText(fullContent.toString())) {
                throw new AiProviderException(
                        "INVALID_AI_OUTPUT",
                        HttpStatus.BAD_GATEWAY,
                        "AI provider returned an empty streamed completion."
                );
            }
            return fullContent.toString();
        } catch (CancellationException | AiProviderException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new CancellationException("AI generation interrupted.");
        } catch (HttpTimeoutException ex) {
            throw new AiProviderException(
                    "AI_PROVIDER_TIMEOUT",
                    HttpStatus.GATEWAY_TIMEOUT,
                    isLocal
                            ? "Local model timed out while loading or generating. Please wait a moment and retry."
                            : "AI provider stream timed out. Please retry."
            );
        } catch (Exception ex) {
            Throwable cause = ex.getCause();
            log.warn("AI provider stream failed [provider={}, type={}, cause={}]",
                    endpoint.providerType(),
                    ex.getClass().getSimpleName(),
                    cause != null ? cause.getClass().getSimpleName() : "none");
            throw new AiProviderException(
                    "AI_PROVIDER_UNAVAILABLE",
                    HttpStatus.BAD_GATEWAY,
                    isLocal
                            ? "Could not reach local AI server. Confirm Ollama or LM Studio is running on your PC."
                            : "Failed to stream from AI provider endpoint."
            );
        }
    }

    private String streamGemini(
            ResolvedEndpoint endpoint,
            AiGenerationRequest request,
            BiConsumer<String, String> onFieldDelta,
            BooleanSupplier cancelled
    ) {
        Duration requestTimeout = Duration.ofMillis(appProperties.ai().timeoutMs());
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", request.systemPrompt()))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", request.userPrompt())))),
                "generationConfig", Map.of(
                        "temperature", 0.0,
                        "responseMimeType", "application/json"
                )
        );
        try {
            String jsonBody = objectMapper.writeValueAsString(body);
            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint.baseUrl() + "/models/" + endpoint.model() + ":streamGenerateContent?alt=sse"))
                    .timeout(requestTimeout)
                    .header("x-goog-api-key", endpoint.apiKey())
                    .header("Content-Type", "application/json")
                    .header("Accept", "text/event-stream")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<InputStream> response = streamingHttpClient.send(
                    httpRequest,
                    HttpResponse.BodyHandlers.ofInputStream()
            );

            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                try (InputStream err = response.body()) {
                    err.readAllBytes();
                }
                throw mapStatusFailure(status);
            }

            StringBuilder fullContent = new StringBuilder();
            JsonStreamFieldExtractor extractor = new JsonStreamFieldExtractor(onFieldDelta);

            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (cancelled.getAsBoolean()) {
                        throw new CancellationException("AI generation cancelled by user.");
                    }
                    String trimmed = line.trim();
                    if (!trimmed.startsWith("data:")) {
                        continue;
                    }
                    String payload = trimmed.substring(5).trim();
                    if (payload.isEmpty() || "[DONE]".equals(payload)) {
                        continue;
                    }
                    JsonNode chunk = objectMapper.readTree(payload);
                    JsonNode textNode = chunk.path("candidates").path(0).path("content").path("parts").path(0).path("text");
                    if (!textNode.isMissingNode() && !textNode.isNull()) {
                        String piece = textNode.asText("");
                        if (!piece.isEmpty()) {
                            fullContent.append(piece);
                            extractor.accept(piece);
                        }
                    }
                }
            }

            if (cancelled.getAsBoolean()) {
                throw new CancellationException("AI generation cancelled by user.");
            }
            if (!StringUtils.hasText(fullContent.toString())) {
                throw new AiProviderException(
                        "INVALID_AI_OUTPUT",
                        HttpStatus.BAD_GATEWAY,
                        "Gemini provider returned an empty streamed candidate."
                );
            }
            return fullContent.toString();
        } catch (CancellationException | AiProviderException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new CancellationException("AI generation interrupted.");
        } catch (HttpTimeoutException ex) {
            throw new AiProviderException(
                    "AI_PROVIDER_TIMEOUT",
                    HttpStatus.GATEWAY_TIMEOUT,
                    "Gemini provider stream timed out. Please retry."
            );
        } catch (Exception ex) {
            log.warn("Gemini stream failed [type={}]", ex.getClass().getSimpleName());
            throw new AiProviderException(
                    "AI_PROVIDER_UNAVAILABLE",
                    HttpStatus.BAD_GATEWAY,
                    "Failed to stream from Gemini provider endpoint."
            );
        }
    }

    private ResolvedEndpoint resolveEndpoint(AiGenerationRequest request) {
        boolean isByok = "BYOK".equalsIgnoreCase(request.aiMode());
        if (isByok) {
            String provider = StringUtils.hasText(request.byokProviderType())
                    ? request.byokProviderType().trim().toUpperCase(Locale.ROOT)
                    : "OPENAI_COMPATIBLE";
            boolean isLocal = "LOCAL_OPENAI".equals(provider);

            if (!isLocal && !StringUtils.hasText(request.byokApiKey())) {
                throw new AiProviderException(
                        "BYOK_CREDENTIALS_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "Workspace is configured for BYOK mode, but no BYOK API key was supplied."
                );
            }
            String defaultBase = "GEMINI".equals(provider)
                    ? DEFAULT_GEMINI_BASE_URL
                    : (isLocal ? "http://127.0.0.1:11434/v1" : DEFAULT_OPENAI_BASE_URL);
            String baseUrl = StringUtils.hasText(request.byokBaseUrl())
                    ? request.byokBaseUrl().trim()
                    : defaultBase;
            if (isLocal && !isLoopbackBaseUrl(baseUrl)) {
                throw new AiProviderException(
                        "LOCAL_AI_INVALID_HOST",
                        HttpStatus.FORBIDDEN,
                        "Local AI endpoints must point to localhost or 127.0.0.1."
                );
            }
            String model = StringUtils.hasText(request.byokModel())
                    ? request.byokModel().trim()
                    : appProperties.ai().defaultModel();
            if (!StringUtils.hasText(model)) {
                throw new AiProviderException(
                        "AI_MODEL_REQUIRED",
                        HttpStatus.BAD_REQUEST,
                        "A target model identifier is required for inference."
                );
            }
            String key = isLocal ? "" : request.byokApiKey().trim();
            return new ResolvedEndpoint(provider, trimTrailingSlash(baseUrl), key, model);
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
        boolean isLocal = "LOCAL_OPENAI".equals(endpoint.providerType());
        RestClient client = isLocal ? localRestClient : restClient;
        Map<String, Object> body = isLocal
                ? Map.of(
                        "model", endpoint.model(),
                        "temperature", 0.0,
                        "stream", false,
                        "messages", List.of(
                                Map.of("role", "system", "content", request.systemPrompt()),
                                Map.of("role", "user", "content", request.userPrompt())
                        )
                )
                : Map.of(
                        "model", endpoint.model(),
                        "temperature", 0.0,
                        "messages", List.of(
                                Map.of("role", "system", "content", request.systemPrompt()),
                                Map.of("role", "user", "content", request.userPrompt())
                        )
                );
        try {
            RestClient.RequestBodySpec spec = client.post()
                    .uri(endpoint.baseUrl() + "/chat/completions")
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON);
            if (StringUtils.hasText(endpoint.apiKey())) {
                spec = spec.header("Authorization", "Bearer " + endpoint.apiKey());
            }
            String responseBody = spec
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
            Throwable cause = ex.getCause();
            log.warn("AI provider request failed [provider={}, type={}, cause={}]",
                    endpoint.providerType(),
                    ex.getClass().getSimpleName(),
                    cause != null ? cause.getClass().getSimpleName() : "none");
            if (ex instanceof HttpTimeoutException || cause instanceof HttpTimeoutException) {
                throw new AiProviderException(
                        "AI_PROVIDER_TIMEOUT",
                        HttpStatus.GATEWAY_TIMEOUT,
                        isLocal
                                ? "Local model timed out while loading or generating. Please wait a moment and retry."
                                : "AI provider request timed out. Please retry."
                );
            }
            throw new AiProviderException(
                    "AI_PROVIDER_UNAVAILABLE",
                    HttpStatus.BAD_GATEWAY,
                    isLocal
                            ? "Could not reach local AI server. Confirm Ollama or LM Studio is running on your PC."
                            : "Failed to reach AI provider endpoint."
            );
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
        String withoutThink = stripReasoningBlocks(rawText);
        String cleaned = extractJsonObjectOrStripFences(withoutThink);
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
                if (StringUtils.hasText(explanation)) {
                    return new AiSqlCandidate(false, List.of(), null, explanation.trim());
                }
                throw new AiProviderException(
                        "INVALID_AI_OUTPUT",
                        HttpStatus.BAD_GATEWAY,
                        "AI provider response contained neither a SQL candidate, clarification questions, nor an explanation."
                );
            }
            return new AiSqlCandidate(false, List.of(), stripTrailingSemicolon(sql.trim()), StringUtils.hasText(explanation) ? explanation.trim() : "");
        } catch (AiProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            // Fallback for smaller local models (Ollama / LM Studio) that emit fenced ```sql ... ```
            // or plain SQL + explanation instead of strict JSON. Extracted SQL still passes through
            // deterministic JSqlParser AST validation and human approval.
            AiSqlCandidate fallback = tryExtractFencedSqlFallback(withoutThink);
            if (fallback != null) {
                return fallback;
            }
            throw new AiProviderException(
                    "INVALID_AI_OUTPUT",
                    HttpStatus.BAD_GATEWAY,
                    "AI provider returned malformed structured output."
            );
        }
    }

    private String stripReasoningBlocks(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.replaceAll("(?is)<think>.*?</think>", "").trim();
    }

    private String extractJsonObjectOrStripFences(String text) {
        String stripped = stripMarkdownCodeFences(text);
        if (stripped.startsWith("{") && stripped.endsWith("}")) {
            return stripped;
        }
        // Scan for the first balanced top-level JSON object in case a local model added prose around it
        int start = stripped.indexOf('{');
        if (start == -1) {
            return stripped;
        }
        boolean inString = false;
        boolean escaped = false;
        int depth = 0;
        for (int i = start; i < stripped.length(); i++) {
            char c = stripped.charAt(i);
            if (escaped) {
                escaped = false;
                continue;
            }
            if (c == '\\' && inString) {
                escaped = true;
                continue;
            }
            if (c == '"') {
                inString = !inString;
                continue;
            }
            if (!inString) {
                if (c == '{') {
                    depth++;
                } else if (c == '}') {
                    depth--;
                    if (depth == 0) {
                        return stripped.substring(start, i + 1);
                    }
                }
            }
        }
        return stripped;
    }

    private AiSqlCandidate tryExtractFencedSqlFallback(String text) {
        if (!StringUtils.hasText(text)) {
            return null;
        }
        int fenceStart = text.toLowerCase(Locale.ROOT).indexOf("```sql");
        if (fenceStart != -1) {
            int sqlStart = text.indexOf('\n', fenceStart);
            if (sqlStart != -1) {
                int fenceEnd = text.indexOf("```", sqlStart + 1);
                if (fenceEnd != -1) {
                    String sql = stripTrailingSemicolon(text.substring(sqlStart + 1, fenceEnd).trim());
                    String before = text.substring(0, fenceStart).trim();
                    String after = text.substring(fenceEnd + 3).trim();
                    String explanation = !before.isEmpty() ? before : after;
                    if (StringUtils.hasText(sql)) {
                        return new AiSqlCandidate(false, List.of(), sql, explanation);
                    }
                }
            }
        }
        String trimmed = stripTrailingSemicolon(stripMarkdownCodeFences(text));
        String upper = trimmed.toUpperCase(Locale.ROOT);
        if (upper.startsWith("SELECT ") || upper.startsWith("WITH ")
                || upper.startsWith("INSERT ") || upper.startsWith("UPDATE ") || upper.startsWith("DELETE ")) {
            return new AiSqlCandidate(false, List.of(), trimmed, "Generated by local AI model.");
        }
        return null;
    }

    private String stripTrailingSemicolon(String sql) {
        String s = sql.trim();
        while (s.endsWith(";")) {
            s = s.substring(0, s.length() - 1).trim();
        }
        return s;
    }

    private AiProviderException mapHttpFailure(RestClientResponseException ex) {
        return mapStatusFailure(ex.getStatusCode().value());
    }

    private AiProviderException mapStatusFailure(int code) {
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

    private boolean isLoopbackBaseUrl(String baseUrl) {
        try {
            URI uri = URI.create(baseUrl);
            String host = uri.getHost();
            if (host == null) {
                return false;
            }
            String lower = host.toLowerCase(Locale.ROOT);
            return "localhost".equals(lower) || "127.0.0.1".equals(lower) || "::1".equals(lower) || "[::1]".equals(lower);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private String trimTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private record ResolvedEndpoint(String providerType, String baseUrl, String apiKey, String model) {
    }
}
