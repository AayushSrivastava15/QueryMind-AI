import { useState } from "react";
import { CheckCircle2, Lock, Play, Sparkles } from "lucide-react";
import { cn } from "../../lib/utils";

export function CoreFeaturesBento() {
  const [aiModeTab, setAiModeTab] = useState<"cloud" | "byok" | "local">("byok");

  return (
    <section id="features" className="border-b border-[#252230] bg-[#0B0A10] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#E9A5FF]">
            Core Capabilities
          </span>
          <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
            Stop translating business questions into SQL.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
            Six tightly integrated subsystems engineered for production Oracle and PostgreSQL
            workflows—combining natural-language reasoning with deterministic database control.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* 1. Natural Language to SQL */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50">
            <div>
              <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#A78BFA]">
                01 · Schema-Linked Generation
              </span>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                Natural Language to SQL
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                Lexical and foreign-key schema retrieval links only the relevant tables and columns
                before generating dialect-accurate Oracle or PostgreSQL statements.
              </p>
            </div>
            <div className="mt-5 rounded-xl border border-[#252230] bg-[#050507] p-3.5 font-[var(--font-mono)] text-[11px]">
              <div className="text-[#A1A1AA]">&ldquo;Active enterprise accounts by MRR&rdquo;</div>
              <div className="mt-2 border-t border-[#252230] pt-2 text-[#E9A5FF]">
                SELECT account_name, SUM(mrr)<br />
                FROM subscriptions WHERE status = &apos;ACTIVE&apos;<br />
                GROUP BY account_name FETCH FIRST 10 ROWS ONLY
              </div>
            </div>
          </article>

          {/* 2. Intelligent SQL Execution */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50">
            <div>
              <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#A78BFA]">
                02 · Live SSE Pipeline
              </span>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                Intelligent SQL Execution
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                Token-by-token SSE streaming paired with a collapsible live activity timeline,
                measured step durations, and explicit single-use execution approvals.
              </p>
            </div>
            <div className="mt-5 space-y-1.5 rounded-xl border border-[#252230] bg-[#050507] p-3.5 text-[11px]">
              {[
                { label: "Inspecting connection", time: "8 ms" },
                { label: "Validating AST policy", time: "11 ms" },
                { label: "Executing approved SELECT", time: "26 ms" },
              ].map((s) => (
                <div key={s.label} className="flex items-center justify-between text-[#F5F3FF]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    {s.label}
                  </span>
                  <span className="font-[var(--font-mono)] text-[10px] text-[#A1A1AA]">{s.time}</span>
                </div>
              ))}
            </div>
          </article>

          {/* 3. Integrated SQL Workspace */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50">
            <div>
              <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#A78BFA]">
                03 · Dockable CodeMirror IDE
              </span>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                Integrated SQL Workspace
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                Independent multi-tab SQL editor with schema autocomplete, formatting, right/bottom
                docking, and unsaved-edit protection that never loses state when hidden.
              </p>
            </div>
            <div className="mt-5 rounded-xl border border-[#252230] bg-[#050507] p-3">
              <div className="flex items-center justify-between border-b border-[#252230] pb-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-[#8B5CF6]/20 px-2 py-0.5 font-[var(--font-mono)] text-[#E9A5FF]">
                    revenue_q4.sql •
                  </span>
                  <span className="px-1.5 font-[var(--font-mono)] text-[#A1A1AA]">audit.sql</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[#A78BFA]">
                  <Play className="h-2.5 w-2.5" /> Run
                </span>
              </div>
              <div className="mt-2 font-[var(--font-mono)] text-[11px] text-[#A1A1AA]">
                <span className="text-[#8B5CF6]">1</span>{" "}
                <span className="text-[#E9A5FF]">SELECT</span> region,{" "}
                <span className="text-[#A78BFA]">COUNT</span>(*) <span className="text-[#E9A5FF]">FROM</span> orders;
              </div>
            </div>
          </article>

          {/* 4. Data Analytics and Visualization */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50">
            <div>
              <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#A78BFA]">
                04 · Buffered Exploration
              </span>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                Data Analytics &amp; Visualization
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                Sort, filter, and paginate owner-scoped buffered result sets without re-querying
                your database, inspect visual distributions, and export sanitized CSV or JSON.
              </p>
            </div>
            <div className="mt-5 rounded-xl border border-[#252230] bg-[#050507] p-3.5">
              <div className="flex items-end justify-between gap-2 h-16 px-1">
                {[44, 72, 58, 94, 68, 82].map((pct, idx) => (
                  <div key={idx} className="flex flex-1 flex-col items-center gap-1 h-full justify-end">
                    <div
                      className="w-full rounded-t bg-gradient-to-t from-[#5B21B6] via-[#8B5CF6] to-[#E9A5FF]"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between font-[var(--font-mono)] text-[10px] text-[#A1A1AA]">
                <span>Buffered Result Breakdown</span>
                <span className="text-[#E9A5FF]">CSV · JSON Safe</span>
              </div>
            </div>
          </article>

          {/* 5. Secure Database Connectivity */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50">
            <div>
              <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#A78BFA]">
                05 · Zero Secret Leakage
              </span>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                Secure Database Connectivity
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                Database passwords are encrypted at rest with AEAD (AES-GCM + contextual AAD),
                tested via non-persisted probes, and never transmitted to external AI providers.
              </p>
            </div>
            <div className="mt-5 space-y-2 rounded-xl border border-[#252230] bg-[#050507] p-3.5 font-[var(--font-mono)] text-[11px]">
              <div className="flex items-center justify-between text-[#F5F3FF]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-[#A78BFA]" />
                  AES-256-GCM Vault
                </span>
                <span className="text-emerald-400">Active</span>
              </div>
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span>TLS Verification</span>
                <span className="text-[#E9A5FF]">VERIFY_FULL</span>
              </div>
            </div>
          </article>

          {/* 6. Flexible AI Models: Cloud, BYOK and Local AI */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50">
            <div>
              <span className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#A78BFA]">
                06 · Replaceable AI Gateway
              </span>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                Cloud, BYOK &amp; Local AI
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                Switch cleanly between QueryMind&apos;s managed cloud endpoint, your own encrypted
                Gemini / OpenAI-compatible key, or local Ollama and LM Studio models.
              </p>
            </div>
            <div className="mt-5 rounded-xl border border-[#252230] bg-[#050507] p-3">
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#111019] p-0.5 text-[11px]">
                {(
                  [
                    { id: "cloud", label: "Cloud" },
                    { id: "byok", label: "BYOK" },
                    { id: "local", label: "Local AI" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAiModeTab(m.id)}
                    className={cn(
                      "rounded-md py-1 font-medium transition-colors cursor-pointer",
                      aiModeTab === m.id
                        ? "bg-[#8B5CF6] text-white"
                        : "text-[#A1A1AA] hover:text-[#F5F3FF]",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 font-[var(--font-mono)] text-[11px] text-[#A1A1AA]">
                <Sparkles className="h-3 w-3 shrink-0 text-[#E9A5FF]" />
                {aiModeTab === "cloud"
                  ? "Managed server inference · Zero frontend keys"
                  : aiModeTab === "byok"
                    ? "Gemini & OpenAI-compatible · Key rotation & audit"
                    : "127.0.0.1 Ollama / LM Studio · Zero external egress"}
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
