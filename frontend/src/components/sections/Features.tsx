import { motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  Database,
  FileSearch,
  History,
  Lock,
  MessageSquareMore,
  Network,
  Sparkles,
} from "lucide-react";
import { FEATURE_ITEMS } from "../../data/landingDemoData";
import { Badge } from "../ui/badge";
import { SpotlightCard } from "../ui/SpotlightCard";

const FEATURE_ICONS: Record<string, typeof Sparkles> = {
  "nl-to-sql": Sparkles,
  "schema-understanding": Network,
  "sql-validation": FileSearch,
  "secure-execution": Lock,
  "interactive-analytics": BarChart3,
  "conversational-followups": MessageSquareMore,
  "query-history": History,
  "multi-database": Database,
};

export function Features() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section id="features" className="border-b border-[rgba(255,255,255,0.09)] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="font-[var(--font-mono)] text-xs uppercase tracking-widest text-[#39D5C8]">
            Capabilities
          </span>
          <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-4xl">
            Built for accurate SQL, governed execution, and rapid insights.
          </h2>
          <p className="mt-3 text-base text-[#929CB2]">
            Every capability is designed around real schema metadata, deterministic SQL checks, and
            clear human oversight.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {FEATURE_ITEMS.map((feature, index) => {
            const Icon = FEATURE_ICONS[feature.id] ?? Sparkles;
            const isWide = feature.span === "wide";
            const isTeal = feature.accent === "teal";

            return (
              <motion.div
                key={feature.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.4,
                  delay: prefersReducedMotion ? 0 : index * 0.04,
                }}
                className={isWide ? "md:col-span-2" : "col-span-1"}
              >
                <SpotlightCard
                  spotlightColor={
                    isTeal ? "rgba(57, 213, 200, 0.13)" : "rgba(139, 124, 255, 0.15)"
                  }
                  className="h-full p-5 sm:p-6"
                >
                  <div className="flex h-full flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${
                            isTeal
                              ? "border-[#39D5C8]/30 bg-[#39D5C8]/10 text-[#39D5C8]"
                              : "border-[#8B7CFF]/30 bg-[#8B7CFF]/12 text-[#B8A8FF]"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <Badge variant={isTeal ? "teal" : "accent"}>{feature.tag}</Badge>
                      </div>

                      <h3 className="mt-4 font-[var(--font-display)] text-lg font-semibold text-[#F5F7FF]">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#929CB2]">
                        {feature.description}
                      </p>
                    </div>

                    {feature.previewSnippet ? (
                      <div className="rounded-lg border border-white/8 bg-[#080B12] px-3 py-2 font-[var(--font-mono)] text-[11px] text-[#B8A8FF]">
                        {feature.previewSnippet}
                      </div>
                    ) : null}
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
