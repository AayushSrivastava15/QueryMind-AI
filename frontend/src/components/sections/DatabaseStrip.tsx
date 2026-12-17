import { Braces, Cpu, Database, FileCode2 } from "lucide-react";

const TECHNOLOGIES = [
  { name: "Oracle Database", detail: "19c+ / Enterprise", icon: Database, accent: "text-[#B8A8FF]" },
  { name: "PostgreSQL", detail: "v14–v17+", icon: Database, accent: "text-[#39D5C8]" },
  { name: "SQL", detail: "Dialect-Aware AST", icon: FileCode2, accent: "text-[#B8A8FF]" },
  { name: "Large Language Models", detail: "Provider-Agnostic", icon: Cpu, accent: "text-[#39D5C8]" },
  { name: "TypeScript", detail: "Type-Safe UI", icon: Braces, accent: "text-[#B8A8FF]" },
] as const;

export function DatabaseStrip() {
  return (
    <section className="border-b border-[rgba(255,255,255,0.09)] bg-[#0D1220]/60 py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-center font-[var(--font-display)] text-sm font-medium tracking-wide text-[#929CB2]">
          One intelligent interface. Multiple databases.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {TECHNOLOGIES.map((tech) => {
            const Icon = tech.icon;
            return (
              <div
                key={tech.name}
                className="flex items-center gap-3 rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#080B12] px-4 py-3 transition-colors hover:border-white/20"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#121A2B]">
                  <Icon className={`h-4 w-4 ${tech.accent}`} />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[#F5F7FF]">{tech.name}</div>
                  <div className="truncate text-[11px] text-[#929CB2]">{tech.detail}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
