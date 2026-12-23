package com.querymind.ai;

import com.querymind.connection.DatabaseEngine;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Deterministic fast-path classifier for obvious non-SQL conversational prompts
 * (greetings, courtesy/acknowledgements, help questions, punctuation-only input).
 * Prevents wasting schema retrieval, LLM calls, and AST governance on inputs that
 * clearly do not request a SQL statement.
 */
@Component
public class PromptIntentClassifier {

    private static final Pattern ALPHANUMERIC_PATTERN = Pattern.compile("[\\p{L}\\p{N}]");

    private static final Pattern GREETING_PATTERN = Pattern.compile(
            "^(hi+|hello+|hey+|heyy+|yo+|sup|hiya|howdy|namaste|greetings|"
                    + "hi\\s+there|hello\\s+there|hey\\s+there|"
                    + "good\\s+morning|good\\s+afternoon|good\\s+evening|good\\s+night)"
                    + "[\\s!.,?~]*$"
    );

    private static final Pattern COURTESY_PATTERN = Pattern.compile(
            "^(thanks|thank\\s+you|thank\\s+you\\s+so\\s+much|thanks\\s+a\\s+lot|thx|ty|tysm|"
                    + "appreciate\\s+it|bye|goodbye|good\\s+bye|see\\s+you|see\\s+ya|cya|take\\s+care)"
                    + "[\\s!.,?~]*$"
    );

    private static final Pattern ACKNOWLEDGEMENT_PATTERN = Pattern.compile(
            "^(ok|okay|got\\s+it|understood|sounds\\s+good|cool|nice|great|awesome|perfect|alright|cheers)"
                    + "[\\s!.,?~]*$"
    );

    private static final Pattern HELP_PATTERN = Pattern.compile(
            "^(help|who\\s+are\\s+you|what\\s+are\\s+you|"
                    + "what\\s+can\\s+you\\s+do|what\\s+do\\s+you\\s+do|"
                    + "how\\s+do\\s+you\\s+work|how\\s+does\\s+this\\s+work|"
                    + "how\\s+can\\s+you\\s+help(\\s+me)?|what\\s+can\\s+i\\s+ask(\\s+you)?)"
                    + "[\\s!.,?~]*$"
    );

    public Optional<AiSqlCandidate> classifyNonSql(String prompt, DatabaseEngine engine) {
        if (!StringUtils.hasText(prompt)) {
            return Optional.of(conversational(
                    "Please enter a question about your database so I can generate and validate a query for you."
            ));
        }

        String trimmed = prompt.trim();
        if (!ALPHANUMERIC_PATTERN.matcher(trimmed).find()) {
            return Optional.of(conversational(
                    "I didn't see a database question in that message. Tell me what data you'd like to inspect or update, and I'll generate safe SQL for your review."
            ));
        }

        String normalized = trimmed.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        String dialectName = engine != null ? engine.name() : "SQL";

        if (GREETING_PATTERN.matcher(normalized).matches()) {
            return Optional.of(conversational(
                    "Hi! I'm QueryMind AI, connected to your **" + dialectName + "** database. "
                            + "Ask me a question in plain English and I'll generate a safe, AST-validated query for your review.\n\n"
                            + "For example:\n"
                            + "- *Show the first 25 rows from a table*\n"
                            + "- *Count records grouped by status*\n"
                            + "- *What tables are available in this schema?*"
            ));
        }

        if (HELP_PATTERN.matcher(normalized).matches()) {
            return Optional.of(conversational(
                    "I translate natural-language questions into dialect-accurate **" + dialectName + "** SQL "
                            + "using your connected schema, then validate every query through our AST policy engine before you decide whether to approve and run it.\n\n"
                            + "- **Supported operations:** `SELECT`, `INSERT`, `UPDATE`, and `DELETE` (with required `WHERE` filters on updates/deletes).\n"
                            + "- **Safety:** I never execute queries automatically—every query requires your explicit approval."
            ));
        }

        if (COURTESY_PATTERN.matcher(normalized).matches()) {
            return Optional.of(conversational(
                    "You're welcome! Let me know whenever you'd like to query or analyze your **" + dialectName + "** database."
            ));
        }

        if (ACKNOWLEDGEMENT_PATTERN.matcher(normalized).matches()) {
            return Optional.of(conversational(
                    "Sounds good! Ask your next database question whenever you're ready."
            ));
        }

        return Optional.empty();
    }

    private AiSqlCandidate conversational(String message) {
        return new AiSqlCandidate(false, List.of(), null, message);
    }
}
