export type SqlTokenType = "keyword" | "function" | "string" | "number" | "comment" | "operator" | "plain";

export interface SqlToken {
  type: SqlTokenType;
  value: string;
}

const KEYWORDS = new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "JOIN",
  "INNER",
  "LEFT",
  "RIGHT",
  "ON",
  "GROUP",
  "BY",
  "ORDER",
  "HAVING",
  "ASC",
  "DESC",
  "AS",
  "AND",
  "OR",
  "NOT",
  "IN",
  "IS",
  "NULL",
  "LIMIT",
  "OFFSET",
  "FETCH",
  "FIRST",
  "NEXT",
  "ROWS",
  "ONLY",
  "WITH",
  "DISTINCT",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "BETWEEN",
  "INTERVAL",
  "DAY",
  "CURRENT_DATE",
]);

const FUNCTIONS = new Set(["COUNT", "SUM", "AVG", "MIN", "MAX", "ROUND", "COALESCE", "DATE_TRUNC", "TO_CHAR"]);

const TOKEN_PATTERN =
  /(--[^\n]*|'(?:''|[^'])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|[(),.;=*<>!+\-/]+|\s+)/g;

/**
 * Lightweight, display-only SQL tokenizer for landing page code previews.
 */
export function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  let match: RegExpExecArray | null;
  TOKEN_PATTERN.lastIndex = 0;

  while ((match = TOKEN_PATTERN.exec(sql)) !== null) {
    const value = match[0];
    if (value.startsWith("--")) {
      tokens.push({ type: "comment", value });
    } else if (value.startsWith("'") && value.endsWith("'")) {
      tokens.push({ type: "string", value });
    } else if (/^\d+(?:\.\d+)?$/.test(value)) {
      tokens.push({ type: "number", value });
    } else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
      const upper = value.toUpperCase();
      if (KEYWORDS.has(upper)) {
        tokens.push({ type: "keyword", value });
      } else if (FUNCTIONS.has(upper)) {
        tokens.push({ type: "function", value });
      } else {
        tokens.push({ type: "plain", value });
      }
    } else if (/^[(),.;=*<>!+\-/]+$/.test(value)) {
      tokens.push({ type: "operator", value });
    } else {
      tokens.push({ type: "plain", value });
    }
  }

  return tokens;
}
