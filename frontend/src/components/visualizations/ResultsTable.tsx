import type { DemoColumn } from "../../types/landing";
import { cn } from "../../lib/utils";

export function ResultsTable({
  columns,
  rows,
  className,
}: {
  columns: DemoColumn[];
  rows: Record<string, string | number>[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-lg border border-white/10 bg-[#080B12]",
        className,
      )}
    >
      <table className="w-full min-w-[360px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-white/10 bg-[#0D1220] text-[#929CB2]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  "px-3 py-2 font-medium tracking-tight",
                  col.align === "right" ? "text-right" : "text-left",
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/6">
          {rows.map((row, idx) => (
            <tr key={idx} className="transition-colors hover:bg-white/[0.03]">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    "px-3 py-2 font-[var(--font-mono)] text-[11.5px] text-[#F5F7FF]",
                    col.align === "right" ? "text-right text-[#39D5C8]" : "text-left",
                  )}
                >
                  {row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
