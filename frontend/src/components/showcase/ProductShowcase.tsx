import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Code2,
  Columns2,
  Database,
  Download,
  Image as ImageIcon,
  Play,
  ShieldCheck,
  Sparkles,
  Table2,
} from "lucide-react";
import authenticStudioImg from "../../assets/images/querymind-studio-live.png";
import { HERO_DEMO_DATA } from "../../data/landingDemoData";
import { cn } from "../../lib/utils";
import { SqlEditor } from "../visualizations/SqlEditor";

export function ProductShowcase() {
  const [activeView, setActiveView] = useState<"ide" | "capture">("ide");
  const [dialect, setDialect] = useState<"oracle" | "postgresql">("postgresql");
  const prefersReducedMotion = useReducedMotion();

  return (
    <section id="showcase" className="border-b border-[#252230] bg-[#050507] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#E9A5FF]">
              Product Architecture
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
              AI Chat and a Dockable SQL IDE in One Unified Workspace.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              Work exclusively in conversational AI, exclusively in the multi-tab CodeMirror SQL
              Workspace, or dock both side by side with real-time SSE activity timelines.
            </p>
          </div>

          <div className="inline-flex self-start rounded-xl border border-[#252230] bg-[#0B0A10] p-1 lg:self-auto">
            <button
              type="button"
              onClick={() => setActiveView("ide")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeView === "ide"
                  ? "bg-[#8B5CF6] text-white"
                  : "text-[#A1A1AA] hover:text-[#F5F3FF]",
              )}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Interactive Split Workspace
            </button>
            <button
              type="button"
              onClick={() => setActiveView("capture")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeView === "capture"
                  ? "bg-[#8B5CF6] text-white"
                  : "text-[#A1A1AA] hover:text-[#F5F3FF]",
              )}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Authentic Live Capture
            </button>
          </div>
        </div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="relative mt-10 overflow-hidden rounded-2xl border border-[#252230] bg-[#0B0A10] shadow-[0_30px_90px_rgba(0,0,0,0.75)]"
        >
          {/* Subtle Royal Purple Top Edge Beam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E9A5FF]/70 to-transparent"
          />

          {/* Window Chrome */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252230] bg-[#111019] px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#252230]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#252230]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" />
              <span className="ml-2 font-[var(--font-mono)] text-[11px] text-[#A1A1AA]">
                QueryMind AI Studio —{" "}
                {activeView === "ide"
                  ? "Representative Split Workspace Preview"
                  : "Authentic Oracle 23ai Session Screenshot"}
              </span>
            </div>

            {activeView === "ide" ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDialect("postgresql")}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-[var(--font-mono)] text-[11px] transition-colors cursor-pointer",
                    dialect === "postgresql"
                      ? "bg-[#8B5CF6]/20 text-[#E9A5FF] border border-[#8B5CF6]/50"
                      : "text-[#A1A1AA] hover:text-[#F5F3FF]",
                  )}
                >
                  PostgreSQL
                </button>
                <button
                  type="button"
                  onClick={() => setDialect("oracle")}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-[var(--font-mono)] text-[11px] transition-colors cursor-pointer",
                    dialect === "oracle"
                      ? "bg-[#8B5CF6]/20 text-[#E9A5FF] border border-[#8B5CF6]/50"
                      : "text-[#A1A1AA] hover:text-[#F5F3FF]",
                  )}
                >
                  Oracle
                </button>
              </div>
            ) : null}
          </div>

          {activeView === "capture" ? (
            <div className="bg-[#050507] p-3 sm:p-5">
              <img
                src={authenticStudioImg}
                alt="Authentic QueryMind AI Studio session connected to Oracle FREEPDB1 showing schema sidebar, AST policy validation, live execution timeline, and buffered result grid"
                loading="lazy"
                className="w-full rounded-xl border border-[#252230]"
              />
              <p className="mt-3 text-center font-[var(--font-mono)] text-xs text-[#A1A1AA]">
                Actual QueryMind AI capture connected to Oracle (`localhost:1521/FREEPDB1`) with
                introspected schema, AST hash verification, and live execution timeline.
              </p>
            </div>
          ) : (
            <div className="grid divide-y divide-[#252230] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left Schema & Connection Sidebar */}
              <div className="bg-[#0B0A10] p-4 lg:col-span-3">
                <div className="rounded-xl border border-[#252230] bg-[#111019] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5F3FF]">
                      {dialect === "oracle" ? "ERP_PROD_ORA" : "ANALYTICS_PG"}
                    </span>
                    <span className="rounded border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-1.5 py-0.5 font-[var(--font-mono)] text-[10px] text-[#E9A5FF]">
                      {dialect === "oracle" ? "ORACLE" : "PG 16"}
                    </span>
                  </div>
                  <p className="mt-1 font-[var(--font-mono)] text-[11px] text-[#A1A1AA]">
                    {dialect === "oracle" ? "db.corp.internal:1521/ORCL" : "pg.analytics.internal:5432"}
                  </p>
                </div>

                <p className="mt-4 font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Introspected Schema
                </p>
                <ul className="mt-2 space-y-1.5 font-[var(--font-mono)] text-xs">
                  {[
                    { name: "customers", cols: "9c" },
                    { name: "orders", cols: "14c" },
                    { name: "order_items", cols: "7c" },
                    { name: "departments", cols: "6c" },
                    { name: "audit_events", cols: "11c" },
                  ].map((tbl, idx) => (
                    <li
                      key={tbl.name}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-2.5 py-1.5",
                        idx < 2
                          ? "border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 text-[#F5F3FF]"
                          : "text-[#A1A1AA]",
                      )}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Database className="h-3 w-3 text-[#A78BFA]" />
                        {tbl.name}
                      </span>
                      <span className="text-[10px] text-[#A1A1AA]">{tbl.cols}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Center AI Chat + Live SSE Activity Timeline */}
              <div className="flex flex-col justify-between bg-[#050507] p-4 sm:p-5 lg:col-span-4">
                <div className="space-y-3.5">
                  <div className="ml-auto max-w-[90%] rounded-2xl border border-[#252230] bg-[#111019] px-3.5 py-2.5 text-xs text-[#F5F3FF]">
                    {HERO_DEMO_DATA.question}
                  </div>

                  {/* Live Activity Timeline Preview */}
                  <div className="rounded-xl border border-[#252230] bg-[#111019] p-3 text-xs">
                    <div className="flex items-center justify-between border-b border-[#252230] pb-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F3FF]">
                        <Sparkles className="h-3.5 w-3.5 text-[#E9A5FF]" />
                        Live Activity Timeline
                      </span>
                      <span className="font-[var(--font-mono)] text-[10px] text-[#A78BFA]">
                        5 steps · 1.18s
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-[11px] text-[#A1A1AA]">
                      {[
                        "Inspecting database connection",
                        "Linking customers & orders foreign keys",
                        "Streaming dialect-accurate SQL",
                        "AST security & read-only policy verified",
                      ].map((step) => (
                        <li key={step} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-[#F5F3FF]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        Policy: ALLOW · SELECT
                      </span>
                      <span className="font-[var(--font-mono)] text-[10px] text-[#A1A1AA]">
                        AST 8f4c19b2
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#A1A1AA]">
                      Sent to SQL Workspace Tab 1 · Explicit approval required before execution.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Docked SQL Workspace + Results + Visual Breakdown */}
              <div className="bg-[#0B0A10] p-4 sm:p-5 lg:col-span-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/40 bg-[#111019] px-2.5 py-1 text-xs font-medium text-[#F5F3FF]">
                    <Code2 className="h-3.5 w-3.5 text-[#A78BFA]" />
                    top_customers.sql
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#8B5CF6] px-2.5 py-1 font-semibold text-white">
                      <Play className="h-3 w-3" />
                      Approve &amp; Run
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#252230] bg-[#111019] px-2 py-1 text-[#A1A1AA]">
                      <Download className="h-3 w-3" />
                      CSV
                    </span>
                  </div>
                </div>

                <SqlEditor
                  sql={
                    dialect === "oracle"
                      ? HERO_DEMO_DATA.oracleSql
                      : HERO_DEMO_DATA.postgresqlSql
                  }
                  dialectLabel={dialect === "oracle" ? "ORACLE SQL" : "POSTGRESQL"}
                />

                {/* Results + Visual Bar Analytics */}
                <div className="mt-3 rounded-xl border border-[#252230] bg-[#111019] p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F3FF]">
                      <Table2 className="h-3.5 w-3.5 text-[#A78BFA]" />
                      Results &amp; Spend Distribution (Sample Preview)
                    </span>
                    <span className="font-[var(--font-mono)]">5 rows · 24ms</span>
                  </div>
                  <div className="space-y-2">
                    {HERO_DEMO_DATA.rows.slice(0, 4).map((row) => (
                      <div key={row.full_name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#F5F3FF]">{row.full_name}</span>
                          <span className="font-[var(--font-mono)] text-[#E9A5FF]">
                            {row.total_spent}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#050507]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#E9A5FF]"
                            style={{ width: `${row.chartPct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
