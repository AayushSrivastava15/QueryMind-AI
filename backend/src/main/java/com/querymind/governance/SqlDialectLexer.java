package com.querymind.governance;

import com.querymind.connection.DatabaseEngine;
import java.util.Locale;

/**
 * Dialect-aware lexical scanner handling Oracle q'[...]' quoting, PostgreSQL $$...$$ dollar-quoting,
 * comments, and strict single-statement enforcement prior to JSqlParser AST construction (M-5).
 */
final class SqlDialectLexer {

    private SqlDialectLexer() {
    }

    record LexResult(
            boolean rejected,
            String violationCode,
            String violationMessage,
            String trimmedCanonicalSql,
            String parserNormalizedSql,
            String firstTopLevelKeyword
    ) {
    }

    static LexResult scanAndNormalize(String rawSql, DatabaseEngine dialect) {
        if (rawSql == null || rawSql.isBlank()) {
            return new LexResult(true, "EMPTY_SQL", "SQL statement must not be empty.", null, null, null);
        }

        String trimmed = rawSql.trim();
        StringBuilder parserOut = new StringBuilder(trimmed.length());
        StringBuilder canonicalOut = new StringBuilder(trimmed.length());

        int len = trimmed.length();
        int i = 0;
        boolean seenStatementEndSemicolon = false;
        String firstKeyword = null;

        while (i < len) {
            char c = trimmed.charAt(i);

            // Whitespace
            if (Character.isWhitespace(c)) {
                parserOut.append(c);
                canonicalOut.append(c);
                i++;
                continue;
            }

            // Line comment --
            if (c == '-' && i + 1 < len && trimmed.charAt(i + 1) == '-') {
                int nl = trimmed.indexOf('\n', i + 2);
                if (nl == -1) {
                    break;
                }
                parserOut.append('\n');
                canonicalOut.append('\n');
                i = nl + 1;
                continue;
            }

            // Block comment /* ... */
            if (c == '/' && i + 1 < len && trimmed.charAt(i + 1) == '*') {
                int close = trimmed.indexOf("*/", i + 2);
                if (close == -1) {
                    return new LexResult(true, "UNTERMINATED_COMMENT", "SQL contains an unterminated block comment.", null, null, null);
                }
                parserOut.append(' ');
                canonicalOut.append(' ');
                i = close + 2;
                continue;
            }

            // If we already saw a top-level semicolon and now encounter another non-comment token => stacked query!
            if (seenStatementEndSemicolon) {
                return new LexResult(
                        true,
                        "MULTI_STATEMENT_PROHIBITED",
                        "Multiple or stacked SQL statements are prohibited.",
                        null,
                        null,
                        firstKeyword
                );
            }

            // Oracle alternative quoting: q'[...]' / Q'{...}'
            if (dialect == DatabaseEngine.ORACLE
                    && (c == 'q' || c == 'Q')
                    && i + 2 < len
                    && trimmed.charAt(i + 1) == '\'') {
                char openDelim = trimmed.charAt(i + 2);
                char closeDelim = matchingOracleQuoteDelimiter(openDelim);
                String endSeq = "" + closeDelim + '\'';
                int endIdx = trimmed.indexOf(endSeq, i + 3);
                if (endIdx == -1) {
                    return new LexResult(true, "UNTERMINATED_LITERAL", "Unterminated Oracle q-quoted string literal.", null, null, firstKeyword);
                }
                String inner = trimmed.substring(i + 3, endIdx);
                canonicalOut.append(trimmed, i, endIdx + 2);
                parserOut.append('\'').append(inner.replace("'", "''")).append('\'');
                i = endIdx + 2;
                continue;
            }

            // PostgreSQL dollar-quoting: $$...$$ or $tag$...$tag$
            if (dialect == DatabaseEngine.POSTGRESQL && c == '$') {
                int tagEnd = findDollarQuoteTagEnd(trimmed, i);
                if (tagEnd != -1) {
                    String tag = trimmed.substring(i, tagEnd + 1);
                    int closeIdx = trimmed.indexOf(tag, tagEnd + 1);
                    if (closeIdx == -1) {
                        return new LexResult(true, "UNTERMINATED_LITERAL", "Unterminated PostgreSQL dollar-quoted literal.", null, null, firstKeyword);
                    }
                    String inner = trimmed.substring(tagEnd + 1, closeIdx);
                    canonicalOut.append(trimmed, i, closeIdx + tag.length());
                    parserOut.append('\'').append(inner.replace("'", "''")).append('\'');
                    i = closeIdx + tag.length();
                    continue;
                }
            }

            // Standard single-quoted string '...'
            if (c == '\'') {
                int j = i + 1;
                boolean closed = false;
                while (j < len) {
                    if (trimmed.charAt(j) == '\'') {
                        if (j + 1 < len && trimmed.charAt(j + 1) == '\'') {
                            j += 2;
                        } else {
                            closed = true;
                            j++;
                            break;
                        }
                    } else {
                        j++;
                    }
                }
                if (!closed) {
                    return new LexResult(true, "UNTERMINATED_LITERAL", "Unterminated string literal in SQL.", null, null, firstKeyword);
                }
                canonicalOut.append(trimmed, i, j);
                parserOut.append(trimmed, i, j);
                i = j;
                continue;
            }

            // Double-quoted identifier "..."
            if (c == '"') {
                int j = i + 1;
                boolean closed = false;
                while (j < len) {
                    if (trimmed.charAt(j) == '"') {
                        if (j + 1 < len && trimmed.charAt(j + 1) == '"') {
                            j += 2;
                        } else {
                            closed = true;
                            j++;
                            break;
                        }
                    } else {
                        j++;
                    }
                }
                if (!closed) {
                    return new LexResult(true, "UNTERMINATED_IDENTIFIER", "Unterminated quoted identifier in SQL.", null, null, firstKeyword);
                }
                canonicalOut.append(trimmed, i, j);
                parserOut.append(trimmed, i, j);
                i = j;
                continue;
            }

            // Top-level semicolon
            if (c == ';') {
                seenStatementEndSemicolon = true;
                i++;
                continue;
            }

            // Capture first top-level keyword
            if (firstKeyword == null && Character.isLetter(c)) {
                int j = i;
                while (j < len && (Character.isLetterOrDigit(trimmed.charAt(j)) || trimmed.charAt(j) == '_')) {
                    j++;
                }
                firstKeyword = trimmed.substring(i, j).toUpperCase(Locale.ROOT);
            }

            canonicalOut.append(c);
            parserOut.append(c);
            i++;
        }

        String finalCanonical = canonicalOut.toString().trim();
        String finalParserSql = parserOut.toString().trim();
        if (finalCanonical.isEmpty()) {
            return new LexResult(true, "EMPTY_SQL", "SQL statement contains no executable query.", null, null, null);
        }

        return new LexResult(false, null, null, finalCanonical, finalParserSql, firstKeyword);
    }

    private static char matchingOracleQuoteDelimiter(char open) {
        return switch (open) {
            case '[' -> ']';
            case '{' -> '}';
            case '<' -> '>';
            case '(' -> ')';
            default -> open;
        };
    }

    private static int findDollarQuoteTagEnd(String sql, int start) {
        int len = sql.length();
        if (start + 1 >= len) {
            return -1;
        }
        if (sql.charAt(start + 1) == '$') {
            return start + 1;
        }
        char firstTagChar = sql.charAt(start + 1);
        if (!Character.isLetter(firstTagChar) && firstTagChar != '_') {
            return -1;
        }
        int j = start + 2;
        while (j < len) {
            char ch = sql.charAt(j);
            if (ch == '$') {
                return j;
            }
            if (!Character.isLetterOrDigit(ch) && ch != '_') {
                return -1;
            }
            j++;
        }
        return -1;
    }
}
