import { motion } from 'motion/react';
import { Code2, Database, MessageSquare, Sparkles, Terminal } from 'lucide-react';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function FeaturesSection() {
  return (
    <section id="features" className="silver-hairline-top bg-[#08090B] py-20 sm:py-28">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-12 max-w-2xl"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
            Capabilities
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
            One workspace. Complete control.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Card 1: Conversational AI */}
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.05, ease: EASE }}
            className="surface-card flex flex-col justify-between rounded-2xl p-6 transition-colors duration-300 hover:border-white/[0.18]"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7]">
                <MessageSquare className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-medium tracking-[-0.015em] text-[#F5F6F7]">
                Conversational AI
              </h3>
              <p className="mt-1.5 text-[14px] font-light text-[#A0A4AA]">
                Ask database questions in plain English.
              </p>
            </div>
            <div className="mt-6 space-y-2 rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3.5 text-[12px]">
              <div className="rounded-lg border border-white/[0.07] bg-[#14171B] px-3 py-2 text-[#E5E7EB]">
                Which customers exceeded $50k ARR this quarter?
              </div>
              <div className="flex items-center gap-2 px-1 text-[#737982]">
                <Sparkles className="h-3.5 w-3.5 text-[#A0A4AA]" />
                <span>Schema matched: accounts, subscriptions</span>
              </div>
            </div>
          </motion.article>

          {/* Card 2: Multi-tab SQL Workspace */}
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
            className="surface-card flex flex-col justify-between rounded-2xl p-6 transition-colors duration-300 hover:border-white/[0.18]"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7]">
                <Code2 className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-medium tracking-[-0.015em] text-[#F5F6F7]">
                Multi-tab SQL Workspace
              </h3>
              <p className="mt-1.5 text-[14px] font-light text-[#A0A4AA]">
                Write, edit and execute SQL using an integrated CodeMirror 6 editor.
              </p>
            </div>
            <div className="mt-6 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0D10]">
              <div className="flex items-center gap-1 border-b border-white/[0.07] bg-[#14171B] px-2.5 py-1.5 text-[11px]">
                <span className="rounded bg-[#1A1D22] px-2 py-0.5 text-[#F5F6F7]">
                  revenue_q4.sql
                </span>
                <span className="px-2 py-0.5 text-[#737982]">audit_logs.sql</span>
              </div>
              <div className="px-3.5 py-2.5 font-mono text-[11.5px] leading-5 text-[#A0A4AA]">
                <div>
                  <span className="text-[#E2B4BD]">SELECT</span> region,{' '}
                  <span className="text-[#E2B4BD]">COUNT</span>(*)
                </div>
                <div>
                  <span className="text-[#E2B4BD]">FROM</span> orders{' '}
                  <span className="text-[#E2B4BD]">GROUP BY</span> region;
                </div>
              </div>
            </div>
          </motion.article>

          {/* Card 3: Live Execution Timeline */}
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.15, ease: EASE }}
            className="surface-card flex flex-col justify-between rounded-2xl p-6 transition-colors duration-300 hover:border-white/[0.18]"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7]">
                <Terminal className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-medium tracking-[-0.015em] text-[#F5F6F7]">
                Live Execution Timeline
              </h3>
              <p className="mt-1.5 text-[14px] font-light text-[#A0A4AA]">
                Watch SQL generation, validation and execution through live SSE updates.
              </p>
            </div>
            <div className="mt-6 space-y-2 rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3.5 font-mono text-[11.5px]">
              {[
                ['sql.generated', '0.56s'],
                ['ast.validated', '0.07s'],
                ['query.executed', '0.04s'],
              ].map(([evt, dur]) => (
                <div key={evt} className="flex items-center justify-between text-[#A0A4AA]">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#DCE6FF]" />
                    <span className="text-[#E5E7EB]">{evt}</span>
                  </span>
                  <span className="tabular-nums text-[#737982]">{dur}</span>
                </div>
              ))}
            </div>
          </motion.article>

          {/* Card 4: Database Intelligence */}
          <motion.article
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.2, ease: EASE }}
            className="surface-card flex flex-col justify-between rounded-2xl p-6 transition-colors duration-300 hover:border-white/[0.18]"
          >
            <div>
              <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7]">
                <Database className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-medium tracking-[-0.015em] text-[#F5F6F7]">
                Database Intelligence
              </h3>
              <p className="mt-1.5 text-[14px] font-light text-[#A0A4AA]">
                Work with Oracle and PostgreSQL using dialect-aware SQL generation.
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2.5 font-mono text-[11px]">
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3">
                <p className="font-sans text-[10px] uppercase tracking-[0.08em] text-[#737982]">
                  Oracle
                </p>
                <p className="mt-1 text-[#E5E7EB]">FETCH FIRST 10 ROWS</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3">
                <p className="font-sans text-[10px] uppercase tracking-[0.08em] text-[#737982]">
                  PostgreSQL
                </p>
                <p className="mt-1 text-[#E5E7EB]">LIMIT 10</p>
              </div>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
