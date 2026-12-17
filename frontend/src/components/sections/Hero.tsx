import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, PlayCircle, ShieldCheck } from "lucide-react";
import { buttonVariants } from "../ui/button";
import { GradientText } from "../ui/GradientText";
import { GridBackground } from "../ui/GridBackground";
import { ProductPreview } from "../visualizations/ProductPreview";

export function Hero() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="product"
      className="relative overflow-hidden border-b border-[rgba(255,255,255,0.09)] pt-14 pb-20 sm:pt-20 sm:pb-24"
    >
      <GridBackground />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3.5 py-1 text-xs font-medium text-[#B8A8FF]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#39D5C8]" />
            Schema-Aware SQL Generation with Explicit Approval
          </motion.div>

          <h1 className="font-[var(--font-display)] text-4xl font-bold tracking-tight text-[#F5F7FF] sm:text-6xl sm:leading-[1.08]">
            <span>Your Database.</span>
            <br />
            <GradientText>
              <span>Your Language.</span>
            </GradientText>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#929CB2] sm:text-lg">
            Turn natural language into powerful SQL queries. Connect Oracle and PostgreSQL, explore
            your data, and uncover insights without writing SQL manually.
          </p>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.28 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <a href="#demo" className={buttonVariants({ variant: "primary", size: "lg" })}>
              Explore QueryMind
              <ArrowRight className="h-4 w-4" />
            </a>
            <a href="#how-it-works" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              <PlayCircle className="h-4 w-4 text-[#39D5C8]" />
              See How It Works
            </a>
          </motion.div>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.36 }}
            className="mt-6 text-xs font-medium tracking-wide text-[#929CB2]"
          >
            Built for developers, database administrators and data-driven teams.
          </motion.p>
        </div>

        <div className="mt-12 sm:mt-14">
          <ProductPreview />
        </div>
      </div>
    </section>
  );
}
