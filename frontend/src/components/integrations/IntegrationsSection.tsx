import { motion, useReducedMotion } from "motion/react";
import { CheckCircle2, Cpu, Database, KeyRound, ShieldCheck } from "lucide-react";

export function IntegrationsSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section id="integrations" className="border-b border-[#252230] bg-[#050507] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#A78BFA]">
            Native Database &amp; Model Engines
          </span>
          <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
            One intelligent interface. Multiple databases.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
            Purpose-built dialect adapters isolate Oracle Database and PostgreSQL syntax, catalog
            introspection, transaction semantics, and row-limit rules.
          </p>
        </div>

        {/* Central Intelligence Hub Diagram */}
        <div className="relative mt-14 grid items-center gap-6 lg:grid-cols-11">
          {/* Oracle Database Card */}
          <div className="rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 font-[var(--font-mono)] text-xs font-bold text-[#E9A5FF]">
                  ORA
                </span>
                <div>
                  <h3 className="font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                    Oracle Database
                  </h3>
                  <p className="font-[var(--font-mono)] text-xs text-[#A78BFA]">
                    Implemented · JDBC Thin (ojdbc11)
                  </p>
                </div>
              </div>
            </div>
            <ul className="mt-5 space-y-2 text-xs text-[#A1A1AA]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                <span>Service Name &amp; SID connection modes</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                <span>Dialect-accurate FETCH FIRST N ROWS ONLY &amp; NVL/SYSDATE</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                <span>ALL_TAB_COLUMNS &amp; constraint graph introspection</span>
              </li>
            </ul>
          </div>

          {/* Animated Connection Beams + Central QueryMind Core */}
          <div className="flex flex-col items-center justify-center py-2 lg:col-span-3">
            <div className="relative flex w-full items-center justify-center">
              {/* Fine purple connection line across desktop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/2 hidden h-px -translate-y-1/2 bg-gradient-to-r from-[#8B5CF6]/60 via-[#E9A5FF] to-[#8B5CF6]/60 lg:block"
              />
              {!prefersReducedMotion ? (
                <motion.div
                  aria-hidden="true"
                  animate={{ x: ["-45%", "45%", "-45%"] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                  className="pointer-events-none absolute top-1/2 hidden h-1.5 w-12 -translate-y-1/2 rounded-full bg-[#E9A5FF] blur-[3px] lg:block"
                />
              ) : null}

              <div className="relative z-10 flex flex-col items-center rounded-2xl border border-[#8B5CF6]/60 bg-[#0B0A10] px-5 py-4 text-center shadow-[0_0_48px_rgba(139,92,246,0.25)]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6]/20 text-[#E9A5FF]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <span className="mt-2.5 font-[var(--font-display)] text-sm font-semibold text-[#F5F3FF]">
                  QueryMind Core
                </span>
                <span className="mt-0.5 font-[var(--font-mono)] text-[10px] text-[#A78BFA]">
                  Schema Link · AST · Approval
                </span>
              </div>
            </div>
          </div>

          {/* PostgreSQL Card */}
          <div className="rounded-2xl border border-[#252230] bg-[#111019] p-6 transition-colors hover:border-[#8B5CF6]/50 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 font-[var(--font-mono)] text-xs font-bold text-[#A78BFA]">
                  PG
                </span>
                <div>
                  <h3 className="font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
                    PostgreSQL
                  </h3>
                  <p className="font-[var(--font-mono)] text-xs text-[#A78BFA]">
                    Implemented · pgJDBC Driver
                  </p>
                </div>
              </div>
            </div>
            <ul className="mt-5 space-y-2 text-xs text-[#A1A1AA]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                <span>Configurable SSL / VERIFY_FULL TLS modes</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                <span>Explicit casts, DATE_TRUNC, COALESCE &amp; LIMIT caps</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                <span>Foreign-key relationship discovery across schemas</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Supported AI Provider Modes */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Database,
              title: "QueryMind Managed API",
              badge: "Implemented",
              desc: "Server-managed cloud inference with zero API key exposure in the browser.",
            },
            {
              icon: KeyRound,
              title: "Encrypted BYOK Vault",
              badge: "Implemented",
              desc: "Bring your own Gemini or OpenAI-compatible key protected with AEAD encryption.",
            },
            {
              icon: Cpu,
              title: "Local AI (Ollama & LM Studio)",
              badge: "Implemented · Desktop",
              desc: "Auto-discovers local models on 127.0.0.1 (:11434 / :1234) so schema stays on your machine.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#252230] bg-[#0B0A10] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#252230] bg-[#111019] text-[#A78BFA]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="rounded-full border border-[#252230] bg-[#111019] px-2.5 py-0.5 font-[var(--font-mono)] text-[10px] text-[#E9A5FF]">
                    {item.badge}
                  </span>
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-[#F5F3FF]">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
