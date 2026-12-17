import { motion, useReducedMotion } from "motion/react";
import type { WorkflowStep } from "../../types/landing";

export function WorkflowTimeline({ steps }: { steps: WorkflowStep[] }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="relative">
      {/* Desktop horizontal connector line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-9 right-12 left-12 hidden h-px bg-gradient-to-r from-[#8B7CFF]/40 via-[#39D5C8]/40 to-[#8B7CFF]/40 lg:block"
      />

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((item, idx) => (
          <motion.div
            key={item.step}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{
              duration: 0.42,
              delay: prefersReducedMotion ? 0 : idx * 0.09,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative flex flex-col rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#0D1220] p-5 transition-colors hover:border-[#8B7CFF]/40"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#8B7CFF]/40 bg-[#8B7CFF]/12 font-[var(--font-mono)] text-xs font-semibold text-[#B8A8FF]">
                {item.step}
              </span>
              {idx < steps.length - 1 ? (
                <span className="hidden font-[var(--font-mono)] text-xs text-[#525C72] lg:inline">
                  →
                </span>
              ) : (
                <span className="font-[var(--font-mono)] text-[11px] text-[#39D5C8]">Ready</span>
              )}
            </div>
            <h3 className="font-[var(--font-display)] text-base font-semibold text-[#F5F7FF]">
              {item.title}
            </h3>
            <p className="mt-1.5 text-sm text-[#F5F7FF]/85">{item.description}</p>
            <p className="mt-2 text-xs leading-relaxed text-[#929CB2]">{item.detail}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
