import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { tokenizeSql, type SqlTokenType } from "../../lib/sqlHighlight";
import { cn } from "../../lib/utils";

const TOKEN_CLASSES: Record<SqlTokenType, string> = {
  keyword: "text-[#B8A8FF] font-medium",
  function: "text-[#39D5C8]",
  string: "text-amber-300",
  number: "text-emerald-300",
  comment: "text-[#68738A] italic",
  operator: "text-[#929CB2]",
  plain: "text-[#F5F7FF]",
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
        "overflow-hidden rounded-lg border border-white/10 bg-[#080B12] text-left",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-white/8 bg-[#0D1220] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#39D5C8]" />
          <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#929CB2]">
            {dialectLabel ?? "SQL Preview"}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[#929CB2] transition-colors hover:bg-white/8 hover:text-[#F5F7FF] cursor-pointer"
          aria-label="Copy SQL"
        >
          {copied ? <Check className="h-3 w-3 text-[#39D5C8]" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="overflow-x-auto p-3 font-[var(--font-mono)] text-xs leading-6">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, lineIndex) => {
              const tokens = tokenizeSql(line);
              return (
                <tr key={lineIndex}>
                  <td className="w-7 select-none pr-3 text-right text-[11px] text-[#525C72]">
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
