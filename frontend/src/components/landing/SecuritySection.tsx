import { motion } from 'motion/react';
import { CheckCircle2, Layers, Lock, ShieldCheck } from 'lucide-react';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const SECURITY_ITEMS = [
  {
    title: 'Deterministic SQL AST validation',
    detail: 'Every generated query is parsed structurally before it can be approved.',
    icon: ShieldCheck,
  },
  {
    title: 'Explicit user approval',
    detail: 'Nothing executes against your database without an affirmative confirmation.',
    icon: CheckCircle2,
  },
  {
    title: 'Restricted SQL execution',
    detail: 'Disallowed statements and multi-statement payloads are rejected pre-flight.',
    icon: Lock,
  },
  {
    title: 'Tenant-aware database isolation',
    detail: 'Workspace sessions and connections stay strictly scoped per tenant.',
    icon: Layers,
  },
];

export function SecuritySection() {
  return (
    <section
      id="security"
      className="silver-hairline-top relative overflow-hidden bg-[#08090B] py-20 sm:py-28"
    >
      {/* Subtle monochrome architectural monolith background + live schematic vault traces */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div
          className="absolute left-1/2 top-1/2 h-[380px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse 60% 55% at 50% 50%, rgba(220, 230, 255, 0.08) 0%, transparent 72%)',
          }}
        />
        <img
          src="/assets/architecture-monolith.jpg"
          alt=""
          loading="lazy"
          className="security-monolith-breathe absolute right-[-6%] top-1/2 h-[540px] w-[540px] -translate-y-1/2 object-contain opacity-[0.16]"
          style={{
            maskImage: 'radial-gradient(circle at center, black 35%, transparent 74%)',
            WebkitMaskImage: 'radial-gradient(circle at center, black 35%, transparent 74%)',
          }}
        />
        <svg
          viewBox="0 0 1200 480"
          fill="none"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <filter id="securityGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Base static schematic rails & vault frames */}
          <g opacity="0.14">
            <path d="M120 120H1080" stroke="#DCE6FF" strokeDasharray="4 8" />
            <path d="M120 240H1080" stroke="#DCE6FF" strokeDasharray="4 8" />
            <path d="M120 360H1080" stroke="#DCE6FF" strokeDasharray="4 8" />
            <rect x="420" y="90" width="360" height="300" rx="18" stroke="#DCE6FF" />
            <rect x="460" y="130" width="280" height="220" rx="12" stroke="#DCE6FF" />
          </g>

          {/* Live horizontal schematic rail pulses */}
          <path
            d="M120 120H1080"
            pathLength={1000}
            stroke="#F5F6F7"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.55"
            filter="url(#securityGlow)"
            className="security-rail-pulse"
          />
          <path
            d="M120 240H1080"
            pathLength={1000}
            stroke="#DCE6FF"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.48"
            filter="url(#securityGlow)"
            className="security-rail-pulse-delay"
          />
          <path
            d="M120 360H1080"
            pathLength={1000}
            stroke="#F5F6F7"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.5"
            filter="url(#securityGlow)"
            className="security-rail-pulse-slow"
          />

          {/* Live concentric vault perimeter traces */}
          <rect
            x="420"
            y="90"
            width="360"
            height="300"
            rx="18"
            pathLength={1000}
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.48"
            filter="url(#securityGlow)"
            className="security-vault-outer"
          />
          <rect
            x="460"
            y="130"
            width="280"
            height="220"
            rx="12"
            pathLength={1000}
            stroke="#DCE6FF"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.42"
            filter="url(#securityGlow)"
            className="security-vault-inner"
          />
        </svg>
      </div>

      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-12 max-w-2xl"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
            Safety Architecture
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
            Security is not an afterthought.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {SECURITY_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: EASE }}
                className="group surface-card relative overflow-hidden rounded-2xl p-6 backdrop-blur-sm transition-colors duration-300 hover:border-white/[0.22]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 left-1/2 h-24 w-48 -translate-x-1/2 rounded-full bg-white/[0.06] blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7] transition-colors duration-300 group-hover:border-white/[0.24] group-hover:bg-[#20242C]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-[16px] font-medium text-[#F5F6F7]">{item.title}</h3>
                <p className="mt-2 text-[13.5px] font-light leading-relaxed text-[#A0A4AA]">
                  {item.detail}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
