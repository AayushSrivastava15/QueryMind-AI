import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";

const TRADITIONAL_STEPS = [
  "Understand database schema.",
  "Write SQL manually.",
  "Debug syntax errors.",
  "Execute queries.",
  "Export and analyze results.",
];

const QUERYMIND_STEPS = [
  "Ask a question in natural language.",
  "AI understands your schema.",
  "SQL is generated and validated.",
  "Review and approve execution.",
  "Explore results and visualizations.",
];

export function ProblemSolution() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="border-b border-[rgba(255,255,255,0.09)] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-[var(--font-mono)] text-xs uppercase tracking-widest text-[#B8A8FF]">
            Workflow Transformation
          </span>
          <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-4xl">
            Stop translating business questions into SQL.
          </h2>
        </div>

        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-11">
          {/* Traditional Workflow */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="rounded-2xl border border-white/10 bg-[#0D1220] p-6 sm:p-7 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#929CB2]">
                <Clock className="h-4 w-4 text-amber-300/80" />
                Traditional Workflow
              </span>
              <span className="rounded-full border border-white/10 bg-[#080B12] px-2.5 py-0.5 text-[11px] text-[#929CB2]">
                Manual &amp; Error-Prone
              </span>
            </div>

            <ol className="mt-6 space-y-3.5">
              {TRADITIONAL_STEPS.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-3 rounded-lg border border-white/6 bg-[#080B12]/70 px-3.5 py-3 text-sm text-[#929CB2]"
                >
                  <span className="mt-0.5 font-[var(--font-mono)] text-xs text-[#525C72]">
                    0{index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </motion.div>

          {/* Center Transformation Bridge */}
          <div className="flex items-center justify-center lg:col-span-1">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#8B7CFF]/40 bg-[#121A2B] text-[#39D5C8] shadow-[0_0_24px_rgba(139,124,255,0.25)]">
              <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
            </div>
          </div>

          {/* QueryMind Workflow */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="rounded-2xl border border-[#8B7CFF]/35 bg-gradient-to-b from-[#121A2B] to-[#0D1220] p-6 sm:p-7 lg:col-span-5 shadow-[0_0_40px_rgba(139,124,255,0.08)]"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5F7FF]">
                <CheckCircle2 className="h-4 w-4 text-[#39D5C8]" />
                QueryMind Workflow
              </span>
              <span className="rounded-full border border-[#39D5C8]/35 bg-[#39D5C8]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#39D5C8]">
                Guided &amp; Validated
              </span>
            </div>

            <ol className="mt-6 space-y-3.5">
              {QUERYMIND_STEPS.map((step, index) => (
                <li
                  key={step}
                  className="flex items-start gap-3 rounded-lg border border-[#8B7CFF]/20 bg-[#080B12]/80 px-3.5 py-3 text-sm text-[#F5F7FF]"
                >
                  <span className="mt-0.5 font-[var(--font-mono)] text-xs text-[#39D5C8]">
                    0{index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
