import { motion, useReducedMotion } from "motion/react";

/**
 * Lightweight CSS + Motion ambient developer grid background (no heavy WebGL).
 */
export function GridBackground() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: "radial-gradient(ellipse 75% 60% at 50% 25%, #000 40%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 75% 60% at 50% 25%, #000 40%, transparent 100%)",
        }}
      />

      <motion.div
        className="absolute -top-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(139,124,255,0.22) 0%, rgba(57,213,200,0.09) 55%, transparent 75%)",
        }}
        animate={prefersReducedMotion ? undefined : { opacity: [0.7, 0.95, 0.7] }}
        transition={prefersReducedMotion ? undefined : { duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
