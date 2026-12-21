package com.querymind.ai;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class DbErrorSanitizerTest {

    private final DbErrorSanitizer sanitizer = new DbErrorSanitizer();

    @Test
    void scrubsLiteralsJdbcUrlsIpsEmailsAndPasswordsFromDbErrors() {
        String raw = "ORA-00904: column \"SALARY\" invalid for 'alice@company.com' at 10.24.8.15 "
                + "jdbc:oracle:thin:admin/TopSecret@10.24.8.15:1521/PROD password=MySecret123 acct 987654321";

        String sanitized = sanitizer.sanitize(raw);
        assertThat(sanitized).startsWith("[UNKNOWN_IDENTIFIER]");
        assertThat(sanitized)
                .doesNotContain("alice@company.com")
                .doesNotContain("10.24.8.15")
                .doesNotContain("TopSecret")
                .doesNotContain("MySecret123")
                .doesNotContain("987654321");
    }
}
