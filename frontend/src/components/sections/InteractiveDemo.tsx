import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { CheckCircle2, Info, Loader2, Sparkles } from "lucide-react";
import { INTERACTIVE_DEMO_SCENARIOS } from "../../data/landingDemoData";
import type { DemoQueryScenario } from "../../types/landing";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { ResultsTable } from "../visualizations/ResultsTable";
import { SqlEditor } from "../visualizations/SqlEditor";

export function InteractiveDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [selectedScenario, setSelectedScenario] = useState<DemoQueryScenario>(
    INTERACTIVE_DEMO_SCENARIOS[0],
  );
  const [inputText, setInputText] = useState(INTERACTIVE_DEMO_SCENARIOS[0].question);
  const [activeOutput, setActiveOutput] = useState<DemoQueryScenario>(
    INTERACTIVE_DEMO_SCENARIOS[0],
  );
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

    const matched = INTERACTIVE_DEMO_SCENARIOS.find(
      (s) => s.question.toLowerCase() === trimmed.toLowerCase(),
    );

    const targetScenario = matched ?? selectedScenario;
    setCustomInputNotice(
      matched
        ? null
        : "Public landing demo uses simulated sample datasets; showing the closest matching example query.",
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
    }, 320);
  };

  return (
    <section id="demo" className="border-b border-[rgba(255,255,255,0.09)] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="font-[var(--font-mono)] text-xs uppercase tracking-widest text-[#39D5C8]">
              Interactive SQL Demonstration
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-4xl">
              From question to query in seconds.
            </h2>
          </div>
          <Badge variant="amber" className="self-start sm:self-auto">
            <Info className="h-3.5 w-3.5" />
            Simulated Demo · Sample Data Only
          </Badge>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Left panel: Input + Example Buttons + Generate Button */}
          <div className="flex flex-col justify-between rounded-2xl border border-[rgba(255,255,255,0.09)] bg-[#0D1220] p-5 sm:p-6 lg:col-span-5">
            <div>
              <label
                htmlFor="demo-nl-input"
                className="block text-xs font-semibold uppercase tracking-wider text-[#929CB2]"
              >
                Natural Language Question
              </label>
              <textarea
                id="demo-nl-input"
                rows={3}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask a question about your database..."
                className="mt-2.5 w-full resize-none rounded-xl border border-white/12 bg-[#080B12] p-3.5 text-sm text-[#F5F7FF] placeholder:text-[#525C72] focus:border-[#8B7CFF] focus:outline-none focus:ring-2 focus:ring-[#8B7CFF]/30"
              />

              <div className="mt-5">
                <p className="text-xs font-medium text-[#929CB2]">Example questions</p>
                <div className="mt-2.5 flex flex-col gap-2">
                  {INTERACTIVE_DEMO_SCENARIOS.map((scenario) => {
                    const isSelected = selectedScenario.id === scenario.id;
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        onClick={() => handleSelectExample(scenario)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#8B7CFF]/55 bg-[#8B7CFF]/12 text-[#F5F7FF]"
                            : "border-white/8 bg-[#080B12] text-[#929CB2] hover:border-white/20 hover:text-[#F5F7FF]"
                        }`}
                      >
                        <span className="truncate">{scenario.label}</span>
                        <span className="shrink-0 font-[var(--font-mono)] text-[10px] text-[#39D5C8]">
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
                <p className="rounded-lg border border-amber-400/25 bg-amber-400/8 px-3 py-2 text-xs text-amber-200">
                  {customInputNotice}
                </p>
              ) : null}

              <Button
                variant="primary"
                size="lg"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full"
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
              </Button>
            </div>
          </div>

          {/* Right panel: Syntax-Highlighted SQL + Execution Status + Sample Results */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[rgba(255,255,255,0.09)] bg-[#0D1220] p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#080B12] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#8B7CFF]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#39D5C8]" />
                )}
                <span className="font-medium text-[#F5F7FF]">
                  {isGenerating ? "Parsing & validating SQL..." : activeOutput.validationSummary}
                </span>
              </div>
              <span className="font-[var(--font-mono)] text-[11px] text-[#929CB2]">
                Simulated · {activeOutput.executionTimeMs}ms
              </span>
            </div>

            {isGenerating ? (
              <div role="status" aria-busy="true" className="space-y-4">
                <span className="sr-only">Generating SQL and preview results...</span>
                <div className="rounded-xl border border-white/10 bg-[#080B12] p-4 space-y-2.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
                <div className="rounded-xl border border-white/10 bg-[#080B12] p-4 space-y-2.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3.5 w-24" />
                  </div>
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ) : (
              <>
                <SqlEditor sql={activeOutput.sql} dialectLabel={activeOutput.dialectLabel} />

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs text-[#929CB2]">
                    <span>Sample Results ({activeOutput.rows.length} rows)</span>
                    <span className="font-[var(--font-mono)] text-[11px]">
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
