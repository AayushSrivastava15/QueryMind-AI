package com.querymind.ai;

import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Classifies and scrubs database error text before inclusion in regeneration prompts
 * so row values, connection URLs, IPs, and secrets never leak to external AI providers (§5.4.1).
 */
@Component
public class DbErrorSanitizer {

    private static final int MAX_SUMMARY_LEN = 240;
    private static final Pattern SINGLE_QUOTED = Pattern.compile("'([^']|'')*'");
    private static final Pattern JDBC_URI = Pattern.compile("(?i)jdbc:[A-Za-z0-9:@/._?=&-]+");
    private static final Pattern IPV4 = Pattern.compile("\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b");
    private static final Pattern EMAIL = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern LONG_NUMBER = Pattern.compile("\\b\\d{5,}\\b");
    private static final Pattern SECRET_ASSIGNMENT = Pattern.compile("(?i)(password|passwd|pwd|secret|token|key)\\s*[:=]\\s*\\S+");

    public String sanitize(String rawError) {
        if (!StringUtils.hasText(rawError)) {
            return null;
        }
        String category = classify(rawError);
        String scrubbed = rawError.trim();
        scrubbed = JDBC_URI.matcher(scrubbed).replaceAll("<REDACTED_JDBC_URI>");
        scrubbed = SECRET_ASSIGNMENT.matcher(scrubbed).replaceAll("$1=<REDACTED>");
        scrubbed = SINGLE_QUOTED.matcher(scrubbed).replaceAll("'<REDACTED_LITERAL>'");
        scrubbed = EMAIL.matcher(scrubbed).replaceAll("<REDACTED_EMAIL>");
        scrubbed = IPV4.matcher(scrubbed).replaceAll("<REDACTED_IP>");
        scrubbed = LONG_NUMBER.matcher(scrubbed).replaceAll("<NUM>");
        scrubbed = scrubbed.replaceAll("\\s+", " ").trim();

        if (scrubbed.length() > MAX_SUMMARY_LEN) {
            scrubbed = scrubbed.substring(0, MAX_SUMMARY_LEN) + "...";
        }
        return "[" + category + "] " + scrubbed;
    }

    private String classify(String raw) {
        String upper = raw.toUpperCase(Locale.ROOT);
        if (upper.contains("ORA-00904") || upper.contains("ORA-00942") || upper.contains("DOES NOT EXIST")) {
            return "UNKNOWN_IDENTIFIER";
        }
        if (upper.contains("ORA-00933") || upper.contains("ORA-00936") || upper.contains("SYNTAX ERROR")) {
            return "SYNTAX_ERROR";
        }
        if (upper.contains("ORA-01722") || upper.contains("ORA-01858") || upper.contains("INVALID INPUT SYNTAX") || upper.contains("TYPE")) {
            return "TYPE_MISMATCH";
        }
        if (upper.contains("ORA-00001") || upper.contains("ORA-02291") || upper.contains("CONSTRAINT")) {
            return "CONSTRAINT_VIOLATION";
        }
        if (upper.contains("ORA-01013") || upper.contains("TIMEOUT") || upper.contains("CANCELED")) {
            return "TIMEOUT";
        }
        return "EXECUTION_ERROR";
    }
}
