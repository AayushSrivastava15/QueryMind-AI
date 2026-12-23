import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { CheckCircle2, Info, Loader2, Sparkles } from "lucide-react";
import { INTERACTIVE_DEMO_SCENARIOS } from "../../data/landingDemoData";
import type { DemoQueryScenario } from "../../types/landing";
import { Skeleton } from "../ui/skeleton";
import { ResultsTable } from "../visualizations/ResultsTable";
import { SqlEditor } from "../visualizations/SqlEditor";

const SALES_BY_DEPT_SCENARIO: DemoQueryScenario = {
  id: "department-sales-year",
  label: "Total sales grouped by department this year",
  dialect: "postgresql",
  dialectLabel: "PostgreSQL",
  question: "Show total sales grouped by department this year.",
  sql: `SELECT d.department_name,
       COUNT(s.sale_id) AS transactions,
       ROUND(SUM(s.amount), 2) AS total_sales
FROM analytics.sales s
JOIN analytics.departments d ON d.department_id = s.department_id
WHERE s.sale_date >= DATE_TRUNC('year', CURRENT_DATE)
GROUP BY d.department_name
ORDER BY total_sales DESC
LIMIT 5;`,
  referencedTables: ["analytics.sales", "analytics.departments"],
  validationSummary: "AST Validated · SELECT Only · Read-Only Transaction",
  executionTimeMs: 29,
  columns: [
    { key: "department_name", label: "Department" },
    { key: "transactions", label: "Transactions", align: "right" },
    { key: "total_sales", label: "Total Sales", align: "right" },
  ],
  rows: [
    { department_name: "Enterprise Cloud", transactions: 1480, total_sales: "$684,200.00" },
    { department_name: "Data Infrastructure", transactions: 1120, total_sales: "$519,450.00" },
    { department_name: "Financial Systems", transactions: 890, total_sales: "$392,110.00" },
    { department_name: "Applied AI", transactions: 640, total_sales: "$318,900.00" },
  ],
};

const ALL_SCENARIOS: DemoQueryScenario[] = [
  SALES_BY_DEPT_SCENARIO,
  ...INTERACTIVE_DEMO_SCENARIOS,
];

const SCENARIO_EXPLANATIONS: Record<string, string> = {
  "department-sales-year":
    "Joins analytics.sales with analytics.departments, filters from the start of the current year using DATE_TRUNC, aggregates transaction count and rounded sales volume, and caps output to 5 rows.",
  "top-departments":
    "Aggregates employee counts per department on Oracle and uses dialect-accurate FETCH FIRST 5 ROWS ONLY ordering.",
  "monthly-revenue-pg":
    "Joins completed Q4 orders with sales regions in PostgreSQL, computing rounded net revenue inside a read-only transaction.",
  "low-stock-oracle":
    "Filters active products whose on-hand inventory has dropped below their configured reorder threshold, ranked by largest deficit.",
};

export function NaturalLanguageDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [selectedScenario, setSelectedScenario] = useState<DemoQueryScenario>(ALL_SCENARIOS[0]);
  const [inputText, setInputText] = useState(ALL_SCENARIOS[0].question);
  const [activeOutput, setActiveOutput] = useState<DemoQueryScenario>(ALL_SCENARIOS[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [customInputNotice, setCustomInputNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSelectExample = (scenario: DemoQueryScenario) => {
    setSelectedScenario(scenario);
    setInputText(scenario.question);
    setCustomInputNotice(null);
  };

  const handleGenerate = () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      setCustomInputNotice("Enter a natural-language question or select an example above.");
      return;
    }

    const matched = ALL_SCENARIOS.find(
      (s) => s.question.toLowerCase() === trimmed.toLowerCase(),
    );

    const targetScenario = matched ?? selectedScenario;
    setCustomInputNotice(
      matched
        ? null
        : "Interactive product demo uses curated sample datasets; displaying the closest matching governed query.",
    );

    if (prefersReducedMotion) {
      setActiveOutput(targetScenario);
      setIsGenerating(false);
      return;
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setIsGenerating(true);
    timerRef.current = window.setTimeout(() => {
      setActiveOutput(targetScenario);
      setIsGenerating(false);
    }, 280);
  };

  return (
    <section id="demo" className="border-b border-[#252230] bg-[#0B0A10] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#A78BFA]">
              Interactive Product Demo
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
              From question to query in seconds.
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-200 sm:self-auto">
            <Info className="h-3.5 w-3.5" />
            Simulated Demo · Sample Data Only
          </span>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Left Conversational Prompt Selector */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-5 sm:p-6 lg:col-span-5">
            <div>
              <label
                htmlFor="demo-nl-input"
                className="block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
              >
                Natural Language Question
              </label>
              <textarea
                id="demo-nl-input"
                rows={3}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask a question about your database..."
                className="mt-2.5 w-full resize-none rounded-xl border border-[#252230] bg-[#050507] p-3.5 text-sm text-[#F5F3FF] placeholder:text-[#A1A1AA]/50 focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/30"
              />

              <div className="mt-5">
                <p className="text-xs font-medium text-[#A1A1AA]">Try a sample business prompt</p>
                <div className="mt-2.5 flex flex-col gap-2">
                  {ALL_SCENARIOS.map((scenario) => {
                    const isSelected = selectedScenario.id === scenario.id;
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        onClick={() => handleSelectExample(scenario)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#8B5CF6]/70 bg-[#8B5CF6]/15 text-[#F5F3FF]"
                            : "border-[#252230] bg-[#050507] text-[#A1A1AA] hover:border-[#8B5CF6]/40 hover:text-[#F5F3FF]"
                        }`}
                      >
                        <span className="truncate">{scenario.label}</span>
                        <span className="shrink-0 font-[var(--font-mono)] text-[11px] text-[#E9A5FF]">
                          {scenario.dialectLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {customInputNotice ? (
                <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  {customInputNotice}
                </p>
              ) : null}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-5 text-sm font-semibold text-white shadow-[0_0_28px_rgba(139,92,246,0.38)] transition-colors hover:bg-[#7C3AED] disabled:opacity-60 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Simulating SQL Generation...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate SQL
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right AI Explanation + Governed SQL + Sample Results */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[#252230] bg-[#111019] p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#252230] bg-[#050507] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#A78BFA]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
                <span className="font-medium text-[#F5F3FF]">
                  {isGenerating ? "Parsing & validating SQL..." : activeOutput.validationSummary}
                </span>
              </div>
              <span className="font-[var(--font-mono)] text-xs text-[#A1A1AA]">
                Demo Preview · {activeOutput.executionTimeMs}ms
              </span>
            </div>

            {isGenerating ? (
              <div role="status" aria-busy="true" className="space-y-4">
                <span className="sr-only">Generating SQL and preview results...</span>
                <div className="space-y-2.5 rounded-xl border border-[#252230] bg-[#050507] p-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
                <div className="space-y-2.5 rounded-xl border border-[#252230] bg-[#050507] p-4">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[#252230] bg-[#050507] px-4 py-3 text-xs leading-relaxed text-[#A1A1AA]">
                  <span className="font-semibold text-[#E9A5FF]">AI Explanation: </span>
                  {SCENARIO_EXPLANATIONS[activeOutput.id] ??
                    "Generates a single read-only SQL query verified against introspected table metadata."}
                </div>

                <SqlEditor sql={activeOutput.sql} dialectLabel={activeOutput.dialectLabel} />

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs text-[#A1A1AA]">
                    <span>Sample Results ({activeOutput.rows.length} rows)</span>
                    <span className="font-[var(--font-mono)] text-xs">
                      Tables: {activeOutput.referencedTables.join(", ")}
                    </span>
                  </div>
                  <ResultsTable columns={activeOutput.columns} rows={activeOutput.rows} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
