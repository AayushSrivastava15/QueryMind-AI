package com.querymind.ai.stream;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class JsonStreamFieldExtractorTest {

    @Test
    void extractsFieldsAcrossArbitraryChunkBoundaries() {
        Map<String, StringBuilder> collected = new HashMap<>();
        JsonStreamFieldExtractor extractor = new JsonStreamFieldExtractor((field, delta) ->
                collected.computeIfAbsent(field, k -> new StringBuilder()).append(delta)
        );

        String json = "{\"needsClarification\":false,\"sql\":\"SELECT id, \\\"name\\\"\\nFROM employees\\nLIMIT 25\","
                + "\"explanation\":\"Fetches \\u0032\\u0035 employees.\"}";

        // Feed 3 characters at a time to simulate real token-by-token streaming boundaries.
        for (int i = 0; i < json.length(); i += 3) {
            extractor.accept(json.substring(i, Math.min(json.length(), i + 3)));
        }

        assertEquals("SELECT id, \"name\"\nFROM employees\nLIMIT 25", collected.get("sql").toString());
        assertEquals("Fetches 25 employees.", collected.get("explanation").toString());
    }

    @Test
    void extractsClarificationQuestionsArray() {
        StringBuilder clarification = new StringBuilder();
        JsonStreamFieldExtractor extractor = new JsonStreamFieldExtractor((field, delta) -> {
            if ("clarification".equals(field)) {
                clarification.append(delta);
            }
        });

        String json = "{\"needsClarification\":true,\"clarificationQuestions\":[\"Which table?\",\"Which date range?\"],\"sql\":null}";
        extractor.accept(json);

        assertEquals("Which table?\nWhich date range?\n", clarification.toString());
    }
}
