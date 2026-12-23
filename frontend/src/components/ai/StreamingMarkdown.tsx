import { type ReactNode, useMemo } from "react";
import { tokenizeSql, type SqlTokenType } from "../../lib/sqlHighlight";
import { cn } from "../../lib/utils";

const SQL_TOKEN_CLASSES: Record<SqlTokenType, string> = {
  keyword: "text-[var(--qm-code-keyword)] font-semibold",
  function: "text-[var(--qm-code-fn)]",
  string: "text-[var(--qm-code-string)]",
  number: "text-[var(--qm-code-number)]",
  comment: "text-[var(--qm-code-comment)] italic",
  operator: "text-[var(--qm-text-secondary)]",
  plain: "text-[var(--qm-text)]",
};

function isSafeHref(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded border border-[var(--qm-border)] bg-[var(--qm-code-bg)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--qm-accent)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--qm-text)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m && isSafeHref(m[2])) {
        nodes.push(
          <a
            key={key}
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--qm-accent)] underline underline-offset-2 hover:opacity-80"
          >
            {m[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderCodeBlock(code: string, lang: string, key: string): ReactNode {
  const isSql = lang.toLowerCase() === "sql" || lang.toLowerCase() === "oracle" || lang.toLowerCase() === "postgres" || lang.toLowerCase() === "postgresql";
  const lines = code.split("\n");

  return (
    <div
      key={key}
      className="my-2 overflow-hidden rounded-lg border border-[var(--qm-border)] bg-[var(--qm-code-bg)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--qm-border)] bg-[var(--qm-code-header)] px-3 py-1.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--qm-text-secondary)]">
          {lang || "code"}
        </span>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12.5px] leading-5">
        <code>
          {isSql
            ? lines.map((line, i) => (
                <div key={i} className="whitespace-pre">
                  {tokenizeSql(line).map((tok, j) => (
                    <span key={j} className={SQL_TOKEN_CLASSES[tok.type]}>
                      {tok.value}
                    </span>
                  ))}
                  {line.length === 0 ? " " : null}
                </div>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
}

type Block =
  | { type: "code"; lang: string; content: string }
  | { type: "heading"; level: number; text: string }
  | { type: "blockquote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block (supports incomplete fence while streaming)
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)/);
    if (fenceMatch) {
      const lang = fenceMatch[1] ?? "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].startsWith("```")) {
        i++;
      }
      blocks.push({ type: "code", lang, content: codeLines.join("\n") });
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: "heading", level: headingMatch[1].length, text: headingMatch[2] });
      i++;
      continue;
    }

    // Markdown table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const splitRow = (raw: string) =>
        raw
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        quoteLines.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", text: quoteLines.join(" ") });
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("```") &&
      !lines[i].startsWith(">") &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}

/**
 * XSS-safe, dependency-free Markdown renderer supporting streaming content,
 * SQL syntax highlighting, tables, code blocks, lists, and a live cursor indicator.
 */
export function StreamingMarkdown({
  content,
  isStreaming = false,
  className,
}: {
  content: string;
  isStreaming?: boolean;
  className?: string;
}) {
  const blocks = useMemo(() => parseBlocks(content), [content]);

  if (!content && !isStreaming) return null;

  return (
    <div className={cn("space-y-2 text-sm leading-relaxed text-[var(--qm-text)]", className)}>
      {blocks.map((block, idx) => {
        const key = `md-${idx}`;
        switch (block.type) {
          case "code":
            return renderCodeBlock(block.content, block.lang, key);
          case "heading": {
            const cls =
              block.level <= 2
                ? "text-base font-semibold text-[var(--qm-text)]"
                : "text-sm font-semibold text-[var(--qm-text)]";
            return (
              <p key={key} className={cls}>
                {renderInline(block.text, key)}
              </p>
            );
          }
          case "blockquote":
            return (
              <blockquote
                key={key}
                className="border-l-2 border-[var(--qm-accent)] pl-3 text-[var(--qm-text-secondary)] italic"
              >
                {renderInline(block.text, key)}
              </blockquote>
            );
          case "ul":
            return (
              <ul key={key} className="list-disc space-y-1 pl-5 text-[var(--qm-text)]">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{renderInline(item, `${key}-${j}`)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} className="list-decimal space-y-1 pl-5 text-[var(--qm-text)]">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{renderInline(item, `${key}-${j}`)}</li>
                ))}
              </ol>
            );
          case "table":
            return (
              <div key={key} className="overflow-x-auto rounded-lg border border-[var(--qm-border)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
                    <tr>
                      {block.headers.map((h, j) => (
                        <th key={`${key}-h-${j}`} className="px-3 py-2 font-semibold text-[var(--qm-text)]">
                          {renderInline(h, `${key}-h-${j}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--qm-border)]">
                    {block.rows.map((row, r) => (
                      <tr key={`${key}-r-${r}`}>
                        {row.map((cell, c) => (
                          <td key={`${key}-r-${r}-c-${c}`} className="px-3 py-1.5 text-[var(--qm-text-secondary)]">
                            {renderInline(cell, `${key}-r-${r}-c-${c}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return (
              <p key={key} className="text-sm leading-relaxed text-[var(--qm-text)]">
                {renderInline(block.text, key)}
                {isStreaming && idx === blocks.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[var(--qm-accent)] align-middle"
                  />
                ) : null}
              </p>
            );
        }
      })}
      {isStreaming && (blocks.length === 0 || blocks[blocks.length - 1].type !== "paragraph") ? (
        <span
          aria-hidden="true"
          className="inline-block h-4 w-0.5 animate-pulse bg-[var(--qm-accent)] align-middle"
        />
      ) : null}
    </div>
  );
}
