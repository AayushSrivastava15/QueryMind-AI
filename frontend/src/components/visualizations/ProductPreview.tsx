import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  CheckCircle2,
  Database,
  Play,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
} from "lucide-react";
import { HERO_AI_STEPS, HERO_DEMO_DATA } from "../../data/landingDemoData";
import type { DatabaseDialect } from "../../types/landing";
import { Badge } from "../ui/badge";
import { ResultsTable } from "./ResultsTable";
import { SqlEditor } from "./SqlEditor";

export function ProductPreview() {
  const [dialect, setDialect] = useState<DatabaseDialect>("oracle");
  const [approvedPreview, setApprovedPreview] = useState(true);
  const prefersReducedMotion = useReducedMotion();

  const activeSql = dialect === "oracle" ? HERO_DEMO_DATA.oracleSql : HERO_DEMO_DATA.postgresqlSql;
  const activeDbLabel = dialect === "oracle" ? "Oracle Prod-Replica" : "PostgreSQL Analytics";

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative rounded-2xl border border-white/12 bg-[#0D1220]/95 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
    >
      {/* Top window bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121A2B]/80 px-4 py-2.5 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </div>
          <span className="ml-2 font-[var(--font-mono)] text-[11px] text-[#929CB2]">
            workspace / revenue-analytics
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#39D5C8]/30 bg-[#39D5C8]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#39D5C8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#39D5C8]" />
            Connected: {activeDbLabel}
          </span>
          <Badge variant="default" className="text-[10px] uppercase tracking-wider">
            Simulated Preview
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-12">
        {/* Left column: Connections + AI Conversation */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          {/* Database Connection Switcher */}
          <div className="rounded-xl border border-white/8 bg-[#080B12] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#929CB2]">
                Database Connections
              </span>
              <span className="text-[11px] text-[#39D5C8]">Read-Only Policy</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDialect("oracle")}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                  dialect === "oracle"
                    ? "border-[#8B7CFF]/60 bg-[#8B7CFF]/12 text-[#F5F7FF]"
                    : "border-white/8 bg-[#0D1220] text-[#929CB2] hover:text-[#F5F7FF]"
                }`}
              >
                <Database className="h-3.5 w-3.5 shrink-0 text-[#B8A8FF]" />
                <div className="min-w-0">
                  <div className="truncate font-medium">Oracle DB</div>
                  <div className="truncate text-[10px] text-[#929CB2]">19c · ORDERS</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDialect("postgresql")}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                  dialect === "postgresql"
                    ? "border-[#39D5C8]/60 bg-[#39D5C8]/12 text-[#F5F7FF]"
                    : "border-white/8 bg-[#0D1220] text-[#929CB2] hover:text-[#F5F7FF]"
                }`}
              >
                <Database className="h-3.5 w-3.5 shrink-0 text-[#39D5C8]" />
                <div className="min-w-0">
                  <div className="truncate font-medium">PostgreSQL</div>
                  <div className="truncate text-[10px] text-[#929CB2]">v16 · public</div>
                </div>
              </button>
            </div>
          </div>

          {/* AI Conversation & Natural Language Input */}
          <div className="flex flex-1 flex-col justify-between rounded-xl border border-white/8 bg-[#080B12] p-3">
            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#929CB2]">
                <Sparkles className="h-3.5 w-3.5 text-[#8B7CFF]" />
                AI Assistant
              </div>
              <div className="rounded-lg border border-[#8B7CFF]/25 bg-[#121A2B] p-2.5 text-xs text-[#F5F7FF]">
                “{HERO_DEMO_DATA.question}”
              </div>

              <ul className="mt-3 space-y-1.5" aria-label="AI processing stages">
                {HERO_AI_STEPS.map((step) => (
                  <li key={step} className="flex items-center gap-2 text-[11.5px] text-[#929CB2]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#39D5C8]" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D1220] px-2.5 py-1.5 text-[11px] text-[#929CB2]">
              <span className="truncate">Ask a follow-up question...</span>
              <span className="rounded bg-[#8B7CFF]/20 px-1.5 py-0.5 font-[var(--font-mono)] text-[10px] text-[#B8A8FF]">
                ⌘↵
              </span>
            </div>
          </div>
        </div>

        {/* Right column: SQL Preview, Approval Status, Table & Mini Chart */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#080B12] px-3 py-2">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-[#39D5C8]" />
              <span className="font-medium text-[#F5F7FF]">AST Policy Passed</span>
              <span className="text-[#929CB2]">· SELECT only</span>
            </div>
            <button
              type="button"
              onClick={() => setApprovedPreview((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#39D5C8]/40 bg-[#39D5C8]/15 px-2.5 py-1 text-[11px] font-medium text-[#39D5C8] transition-colors hover:bg-[#39D5C8]/25 cursor-pointer"
            >
              <Play className="h-3 w-3" />
              {approvedPreview ? "Approved · 5 rows (34ms)" : "Approve Preview"}
            </button>
          </div>

          <SqlEditor
            sql={activeSql}
            dialectLabel={dialect === "oracle" ? "Oracle SQL (AST Validated)" : "PostgreSQL (AST Validated)"}
          />

          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <ResultsTable columns={HERO_DEMO_DATA.columns} rows={HERO_DEMO_DATA.rows} />
            </div>

            {/* Compact analytics bar visualization */}
            <div className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#080B12] p-3 sm:col-span-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#929CB2]">
                  <BarChart3 className="h-3.5 w-3.5 text-[#8B7CFF]" />
                  Revenue Share
                </span>
                <TerminalSquare className="h-3 w-3 text-[#525C72]" />
              </div>
              <div className="mt-2 space-y-2">
                {HERO_DEMO_DATA.rows.map((row) => (
                  <div key={row.full_name} className="space-y-1">
                    <div className="flex justify-between text-[10px] text-[#929CB2]">
                      <span className="truncate pr-2">{row.full_name.split(" ")[0]}</span>
                      <span className="font-[var(--font-mono)] text-[#F5F7FF]">{row.total_spent}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8B7CFF] to-[#39D5C8]"
                        style={{ width: `${row.chartPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
