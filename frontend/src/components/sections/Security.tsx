import { motion, useReducedMotion } from "motion/react";
import {
  Check,
  DatabaseZap,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

const SECURITY_CONTROLS = [
  {
    icon: KeyRound,
    title: "Protected Database Credentials",
    description: "Database credentials stay isolated on the backend and are never exposed to browsers or AI models.",
  },
  {
    icon: FileCheck2,
    title: "Deterministic SQL Validation",
    description: "Generated SQL is parsed and checked against deterministic rules before execution is permitted.",
  },
  {
    icon: ShieldAlert,
    title: "Permission-Aware Execution",
    description: "Query execution respects database-level user permissions and connection operation limits.",
  },
  {
    icon: UserCheck,
    title: "Explicit User Approval",
    description: "Users inspect and explicitly approve the exact SQL statement before any query runs.",
  },
  {
    icon: Lock,
    title: "Configurable Read-Only Operation",
    description: "Read-only workflows and session modes can be enforced where configured by connection policy.",
  },
  {
    icon: EyeOff,
    title: "Minimized AI Data Exposure",
    description: "Only relevant schema context is shared for generation; sensitive row data is not unnecessarily sent.",
  },
] as const;

export function Security() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="security"
      className="border-b border-[rgba(255,255,255,0.09)] bg-[#0D1220]/45 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Left column: Philosophy & Security Controls */}
          <div className="lg:col-span-7">
            <span className="font-[var(--font-mono)] text-xs uppercase tracking-widest text-[#39D5C8]">
              Security Architecture
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-4xl">
              Intelligence with control.
            </h2>
            <p className="mt-3 max-w-2xl text-base text-[#929CB2]">
              AI-generated SQL is treated as untrusted input. Every query passes through structured
              parsing, deterministic policy checks, and explicit user approval before reaching your
              database.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {SECURITY_CONTROLS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#080B12] p-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#39D5C8]/25 bg-[#39D5C8]/10 text-[#39D5C8]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="font-[var(--font-display)] text-sm font-semibold text-[#F5F7FF]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#929CB2]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column: Deterministic Governance Pipeline Diagram */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="rounded-2xl border border-[rgba(255,255,255,0.09)] bg-[#080B12] p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between border-b border-white/8 pb-4">
              <div>
                <div className="font-[var(--font-mono)] text-[11px] uppercase tracking-wider text-[#B8A8FF]">
                  Governance Boundary
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[#F5F7FF]">
                  Execution Control Pipeline
                </div>
              </div>
              <DatabaseZap className="h-5 w-5 text-[#39D5C8]" />
            </div>

            <div className="mt-5 space-y-3">
              {[
                {
                  stage: "1. AI SQL Candidate",
                  note: "Untrusted draft · Zero execution rights",
                  badge: "Untrusted",
                  tone: "border-amber-400/25 bg-amber-400/8 text-amber-300",
                },
                {
                  stage: "2. AST Parser & Policy Engine",
                  note: "Operation allowlist · Object & predicate checks",
                  badge: "Deterministic",
                  tone: "border-[#8B7CFF]/35 bg-[#8B7CFF]/12 text-[#B8A8FF]",
                },
                {
                  stage: "3. Explicit Human Approval",
                  note: "Bound to exact SQL & connection context",
                  badge: "Required",
                  tone: "border-[#39D5C8]/35 bg-[#39D5C8]/12 text-[#39D5C8]",
                },
                {
                  stage: "4. Pre-Execution Revalidation",
                  note: "Re-verified immediately prior to DB transaction",
                  badge: "Enforced",
                  tone: "border-[#39D5C8]/35 bg-[#39D5C8]/12 text-[#39D5C8]",
                },
              ].map((node, i) => (
                <div key={node.stage}>
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D1220] px-4 py-3">
                    <div>
                      <div className="text-xs font-semibold text-[#F5F7FF]">{node.stage}</div>
                      <div className="mt-0.5 text-[11px] text-[#929CB2]">{node.note}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-[var(--font-mono)] text-[10px] ${node.tone}`}
                    >
                      {node.badge}
                    </span>
                  </div>
                  {i < 3 ? (
                    <div className="ml-6 h-3 w-px bg-white/15" aria-hidden="true" />
                  ) : null}
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2 rounded-lg border border-white/8 bg-[#0D1220] px-3 py-2.5 text-xs text-[#929CB2]">
              <Check className="h-4 w-4 shrink-0 text-[#39D5C8]" />
              <span>AI cannot approve its own generated SQL or bypass policy checks.</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
