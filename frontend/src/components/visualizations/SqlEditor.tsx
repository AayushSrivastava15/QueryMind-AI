import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { tokenizeSql, type SqlTokenType } from "../../lib/sqlHighlight";
import { cn } from "../../lib/utils";

const TOKEN_CLASSES: Record<SqlTokenType, string> = {
  keyword: "text-[var(--qm-code-keyword)] font-semibold",
  function: "text-[var(--qm-code-fn)]",
  string: "text-[var(--qm-code-string)]",
  number: "text-[var(--qm-code-number)]",
  comment: "text-[var(--qm-code-comment)] italic",
  operator: "text-[var(--qm-text-secondary)]",
  plain: "text-[var(--qm-text)]",
};

export function SqlEditor({
  sql,
  dialectLabel,
  className,
}: {
  sql: string;
  dialectLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = sql.split("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-[var(--qm-border)] bg-[var(--qm-code-bg)] text-left",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-[var(--qm-border)] bg-[var(--qm-code-header)] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--qm-accent)]" />
          <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-wider text-[var(--qm-text-secondary)]">
            {dialectLabel ?? "SQL"}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
          aria-label="Copy SQL"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="overflow-x-auto p-3.5 font-[var(--font-mono)] text-[13px] leading-6">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, lineIndex) => {
              const tokens = tokenizeSql(line);
              return (
                <tr key={lineIndex}>
                  <td className="w-8 select-none pr-3.5 text-right text-xs text-[var(--qm-text-muted)]">
                    {lineIndex + 1}
                  </td>
                  <td className="whitespace-pre">
                    {tokens.length === 0
                      ? " "
                      : tokens.map((token, tokenIndex) => (
                          <span key={tokenIndex} className={TOKEN_CLASSES[token.type]}>
                            {token.value}
                          </span>
                        ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
