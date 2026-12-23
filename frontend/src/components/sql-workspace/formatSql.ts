/**
 * Lightweight, dependency-free SQL formatter for Oracle and PostgreSQL dialects.
 * Normalizes major clause keywords to uppercase and inserts clean line breaks while
 * preserving string literals and comments verbatim.
 */
const CLAUSE_BREAKS = [
  "LEFT OUTER JOIN",
  "RIGHT OUTER JOIN",
  "FULL OUTER JOIN",
  "LEFT JOIN",
  "RIGHT JOIN",
  "INNER JOIN",
  "CROSS JOIN",
  "GROUP BY",
  "ORDER BY",
  "FETCH FIRST",
  "UNION ALL",
  "SELECT",
  "FROM",
  "WHERE",
  "HAVING",
  "UNION",
  "LIMIT",
  "OFFSET",
  "VALUES",
  "SET",
  "INSERT INTO",
  "UPDATE",
  "DELETE FROM",
];

const CLAUSE_PATTERN = new RegExp(
  `\\b(${CLAUSE_BREAKS.map((k) => k.replace(/ /g, "\\s+")).join("|")})\\b`,
  "gi",
);

export function formatSql(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  // Temporarily mask single-quoted strings, double-quoted identifiers, and comments
  const tokens: string[] = [];
  const mask = (raw: string) => {
    const id = `__QM_TOK_${tokens.length}__`;
    tokens.push(raw);
    return id;
  };

  let working = trimmed.replace(
    /(--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*")/g,
    mask,
  );

  // Collapse excess whitespace outside protected literals
  working = working.replace(/[ \t\r\n]+/g, " ").trim();

  // Break before major SQL clauses and uppercase them
  working = working.replace(CLAUSE_PATTERN, (match) => {
    const normalized = match.replace(/\s+/g, " ").toUpperCase();
    return `\n${normalized}`;
  });

  // Put top-level AND / OR inside WHERE/HAVING on indented lines
  working = working.replace(/\s+\b(AND|OR)\b\s+/gi, (_, kw: string) => `\n  ${kw.toUpperCase()} `);

  // Format lines with clean indentation
  const lines = working
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (/^(AND|OR)\b/i.test(line)) return `  ${line}`;
      if (/^(LEFT|RIGHT|INNER|FULL|CROSS)\b/i.test(line)) return `  ${line}`;
      return line;
    });

  let formatted = lines.join("\n");

  // Restore protected literals/comments
  formatted = formatted.replace(/__QM_TOK_(\d+)__/g, (_, i) => tokens[Number(i)] ?? "");
  return formatted;
}
