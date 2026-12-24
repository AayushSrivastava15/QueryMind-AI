import { motion } from 'motion/react';
import { Cloud, Cpu, KeyRound } from 'lucide-react';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const OPTIONS = [
  {
    id: 'cloud',
    title: 'Cloud',
    icon: Cloud,
    recommended: true,
    description: "Use QueryMind's managed AI infrastructure.",
    detail: 'Zero setup inference with AST safety checks enabled by default.',
  },
  {
    id: 'byok',
    title: 'BYOK',
    icon: KeyRound,
    recommended: false,
    description: 'Connect your own AI provider credentials with encrypted credential handling.',
    detail: 'Route prompts through your preferred provider account and billing.',
  },
  {
    id: 'local',
    title: 'Local AI',
    icon: Cpu,
    recommended: false,
    description: 'Run models locally through Ollama or LM Studio.',
    detail: 'Keep prompts and schema context on your own workstation.',
  },
];

export function DeploymentSection() {
  return (
    <section id="deployment" className="silver-hairline-top bg-[#101216]/50 py-20 sm:py-28">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-12 max-w-2xl"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
            Deployment
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
            Run where your data lives.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {OPTIONS.map((option, idx) => {
            const Icon = option.icon;
            return (
              <motion.article
                key={option.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: EASE }}
                className={`relative flex flex-col rounded-2xl p-6 transition-colors duration-300 ${
                  option.recommended
                    ? 'border border-white/[0.24] bg-gradient-to-b from-[#1A1D22]/90 to-[#14171B] shadow-[0_0_50px_-18px_rgba(220,230,255,0.22),inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : 'surface-card hover:border-white/[0.18]'
                }`}
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-[#1A1D22] text-[#F5F6F7]">
                    <Icon className="h-4 w-4" />
                  </div>
                  {option.recommended && (
                    <span className="rounded-full border border-white/[0.18] bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#F5F6F7]">
                      Recommended
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-medium tracking-[-0.02em] text-[#F5F6F7]">
                  {option.title}
                </h3>
                <p className="mt-2.5 text-[14px] font-light leading-relaxed text-[#E5E7EB]">
                  {option.description}
                </p>
                <p className="mt-4 border-t border-white/[0.07] pt-4 text-[12.5px] font-light text-[#737982]">
                  {option.detail}
                </p>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
