import { motion } from 'motion/react';
import { ArrowRight, Database, FileCode2 } from 'lucide-react';
import { OracleLogo, PostgresLogo, QueryMindCubeIcon } from './BrandLogo.tsx';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CompatibilitySection() {
  return (
    <section className="silver-hairline-top bg-[#08090B] py-20 sm:py-24">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
            Compatibility
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
            Dialect-aware by design.
          </h2>
        </motion.div>

        {/* Authentic brand logo cards surrounded by monochrome obsidian UI */}
        <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-8 text-center">
            <OracleLogo className="h-6 w-auto" />
            <p className="mt-3 text-[13px] font-light text-[#A0A4AA]">Oracle Database</p>
          </div>
          <div className="surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-8 text-center">
            <div className="inline-flex items-center gap-2.5">
              <PostgresLogo className="h-8 w-8" />
              <span className="text-[18px] font-medium tracking-[-0.02em] text-[#F5F6F7]">
                PostgreSQL
              </span>
            </div>
            <p className="mt-2.5 text-[13px] font-light text-[#A0A4AA]">PostgreSQL</p>
          </div>
        </div>

        {/* Simple visual connection diagram */}
        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-white/[0.08] bg-[#0F1115] px-5 py-6">
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-5">
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#14171B] px-4 py-2.5 text-[13px] text-[#F5F6F7]">
              <QueryMindCubeIcon className="h-4 w-4 text-[#F5F6F7]" />
              <span>QueryMind AI</span>
            </div>
            <ArrowRight className="h-4 w-4 rotate-90 text-[#737982] sm:rotate-0" />
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#14171B] px-4 py-2.5 text-[13px] text-[#E5E7EB]">
              <Database className="h-4 w-4 text-[#A0A4AA]" />
              <span>Database Connection</span>
            </div>
            <ArrowRight className="h-4 w-4 rotate-90 text-[#737982] sm:rotate-0" />
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#14171B] px-4 py-2.5 text-[13px] text-[#F5F6F7]">
              <FileCode2 className="h-4 w-4 text-[#A0A4AA]" />
              <span>SQL Workspace</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
