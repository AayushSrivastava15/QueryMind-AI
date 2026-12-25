import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CheckCircle2, Code2, MessageSquare, Play, ShieldCheck } from 'lucide-react';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS = [
  {
    num: '01',
    title: 'Ask',
    desc: 'Natural-language question',
    icon: MessageSquare,
    preview: '"Top 10 by revenue"',
  },
  {
    num: '02',
    title: 'Generate',
    desc: 'AI dialect SQL synthesis',
    icon: Code2,
    preview: 'SELECT ... LIMIT 10;',
  },
  {
    num: '03',
    title: 'Validate',
    desc: 'Deterministic AST parser',
    icon: ShieldCheck,
    preview: '0 DDL/DML · Safe',
  },
  {
    num: '04',
    title: 'Approve',
    desc: 'Explicit user gate',
    icon: CheckCircle2,
    preview: 'Confirm execution',
  },
  {
    num: '05',
    title: 'Execute',
    desc: 'Live SSE result stream',
    icon: Play,
    preview: '10 rows · 34ms',
  },
];

export function WorkflowSection() {
  const prefersReducedMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || hoveredStep !== null) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % STEPS.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, hoveredStep]);

  const currentStep = hoveredStep ?? activeStep;

  return (
    <section id="how-it-works" className="silver-hairline-top bg-[#101216]/55 py-20 sm:py-28">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end"
        >
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
              Workflow
            </p>
            <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
              From question to query.
            </h2>
          </div>
          <p className="max-w-sm text-[13.5px] font-light text-[#A0A4AA]">
            SQL generation and deterministic AST validation always run as separate, isolated stages.
          </p>
        </motion.div>

        <div className="relative">
          {/* Desktop horizontal signal rail flowing behind the 5 steps */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 hidden h-6 -translate-y-1/2 md:block" aria-hidden="true">
            <svg viewBox="0 0 1000 24" fill="none" className="h-full w-full" preserveAspectRatio="none">
              <defs>
                <filter id="workflowSignalGlow" x="-5%" y="-100%" width="110%" height="300%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <line x1="0" y1="12" x2="1000" y2="12" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
              <line
                x1="0"
                y1="12"
                x2="1000"
                y2="12"
                pathLength={1000}
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.7"
                filter="url(#workflowSignalGlow)"
                className="workflow-signal-beam"
              />
            </svg>
          </div>

          <div className="relative z-10 grid grid-cols-1 gap-4 md:grid-cols-5">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              const isBoundaryStep = step.num === '02' || step.num === '03';
              const isActive = !prefersReducedMotion && currentStep === index;
              const isArrowActive = !prefersReducedMotion && currentStep === index;
              return (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: index * 0.06, ease: EASE }}
                  onMouseEnter={() => setHoveredStep(index)}
                  onMouseLeave={() => setHoveredStep(null)}
                  className="relative flex flex-col"
                >
                  <div
                    className={`surface-card relative flex h-full flex-col overflow-hidden rounded-2xl p-4 transition-colors duration-500 ${
                      isActive
                        ? 'border-white/[0.26]'
                        : isBoundaryStep
                          ? 'border-white/[0.18]'
                          : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent transition-opacity duration-500 ${
                        isActive ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                    <div className="mb-4 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#737982]">
                        <span className={isActive ? 'text-[#F5F6F7] transition-colors duration-300' : 'transition-colors duration-300'}>
                          {step.num}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full bg-[#F5F6F7] shadow-[0_0_8px_rgba(255,255,255,0.85)] transition-opacity duration-500 ${
                            isActive ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      </span>
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[#F5F6F7] transition-colors duration-500 ${
                          isActive
                            ? 'border-white/[0.25] bg-[#22262E]'
                            : 'border-white/[0.1] bg-[#1A1D22]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                    </div>
                    <h3 className="text-[16px] font-medium text-[#F5F6F7]">{step.title}</h3>
                    <p className="mt-1 text-[12.5px] font-light text-[#A0A4AA]">{step.desc}</p>
                    <div className="mt-auto pt-4">
                      <div
                        className={`rounded-lg border bg-[#0B0D10] px-2.5 py-2 font-mono text-[11px] transition-colors duration-500 ${
                          isActive
                            ? 'border-white/[0.16] text-[#F5F6F7]'
                            : 'border-white/[0.08] text-[#D0D4DA]'
                        }`}
                      >
                        {step.preview}
                      </div>
                    </div>
                  </div>
                  {index < STEPS.length - 1 && (
                    <span
                      className={`pointer-events-none absolute -right-3 top-1/2 z-10 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border bg-[#08090B] transition-colors duration-500 md:flex ${
                        isArrowActive
                          ? 'border-white/[0.28] text-[#F5F6F7]'
                          : 'border-white/[0.14] text-[#737982]'
                      }`}
                      aria-hidden="true"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Explicit architectural separation banner */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/[0.1] bg-[#0B0D10]/90 px-4 py-3 text-[12px] text-[#A0A4AA]">
          <span className="font-mono text-[#F5F6F7]">Stage 02 · Probabilistic AI</span>
          <span className="h-3 w-px bg-white/[0.2]" aria-hidden="true" />
          <span className="font-mono text-[#F5F6F7]">Stage 03 · Deterministic AST Gate</span>
          <span className="text-[#737982]">— Never merged into a single step.</span>
        </div>
      </div>
    </section>
  );
}
