package com.querymind.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.common.config.AppProperties;
import org.junit.jupiter.api.Test;

class HttpAiGatewayParseTest {

    private final HttpAiGateway gateway = new HttpAiGateway(
            new AppProperties(
                    "test",
                    "0.1.0",
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null
            ),
            new ObjectMapper()
    );

    @Test
    void parsesLocalModelOutputWithThinkTagsAndSurroundingProse() {
        String raw = """
                <think>Let me inspect TESTING_TABLE columns first.</think>
                Here is the requested JSON:
                ```json
                {
                  "needsClarification": false,
                  "clarificationQuestions": [],
                  "sql": "SELECT * FROM PROJECT2_USER.TESTING_TABLE FETCH FIRST 10 ROWS ONLY;",
                  "explanation": "Selects up to 10 rows from TESTING_TABLE."
                }
                ```
                Hope this helps!
                """;

        AiSqlCandidate parsed = gateway.parseCandidateJson(raw);
        assertFalse(parsed.needsClarification());
        assertEquals("SELECT * FROM PROJECT2_USER.TESTING_TABLE FETCH FIRST 10 ROWS ONLY", parsed.sql());
        assertEquals("Selects up to 10 rows from TESTING_TABLE.", parsed.explanation());
    }

    @Test
    void fallsBackCleanlyWhenLocalModelOutputsFencedSqlWithoutJson() {
        String raw = """
                Retrieves all rows from TESTING_TABLE.
                ```sql
                SELECT ID, NAME FROM TESTING_TABLE FETCH FIRST 25 ROWS ONLY;
                ```
                """;

        AiSqlCandidate parsed = gateway.parseCandidateJson(raw);
        assertFalse(parsed.needsClarification());
        assertEquals("SELECT ID, NAME FROM TESTING_TABLE FETCH FIRST 25 ROWS ONLY", parsed.sql());
        assertEquals("Retrieves all rows from TESTING_TABLE.", parsed.explanation());
    }
}
