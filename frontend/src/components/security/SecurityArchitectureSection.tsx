import {
  CheckCircle2,
  Clock,
  FileCode2,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

const SECURITY_CONTROLS = [
  {
    icon: FileCode2,
    title: "Deterministic AST SQL Validation",
    description:
      "Every AI-generated or manually edited statement is parsed with JSqlParser before execution—blocking DDL, multi-statement payloads, procedural blocks, and unverified objects.",
  },
  {
    icon: UserCheck,
    title: "Immutable Human Approval Binding",
    description:
      "AI never self-executes SQL. Single-use approval challenges bind the exact SQL SHA-256, AST hash, connection config version, target fingerprint, and user ID.",
  },
  {
    icon: ShieldCheck,
    title: "Write-Safety & Missing-WHERE Detection",
    description:
      "Unconditional UPDATE and DELETE statements are flagged or blocked deterministically, and write executions require explicit confirmation with pre-execution revalidation.",
  },
  {
    icon: Lock,
    title: "AEAD Credential & BYOK Protection",
    description:
      "Database passwords and saved BYOK provider keys are encrypted with AES-GCM and workspace-scoped Additional Authenticated Data (AAD)—never returned in API responses or logs.",
  },
  {
    icon: Clock,
    title: "Execution Timeouts & Row Limits",
    description:
      "SELECT queries enforce configurable safety row caps inside read-only transactions, and CSV exports neutralize formula-injection prefixes (=, +, -, @).",
  },
  {
    icon: Layers,
    title: "Workspace Isolation & Audit Trail",
    description:
      "Connections, query sessions, transient result buffers, and immutable security audit events are strictly isolated per authenticated user and workspace.",
  },
  {
    icon: KeyRound,
    title: "Least-Privilege & Local AI Privacy",
    description:
      "Only minimal schema slices—never credentials or confidential table rows—are sent to AI providers, with 100% local loopback inference available on Desktop.",
  },
] as const;

export function SecurityArchitectureSection() {
  return (
    <section id="security" className="border-b border-[#252230] bg-[#050507] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#A78BFA]">
              Deterministic Governance
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
              Intelligence with control.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              Probabilistic AI output is treated as untrusted input at every boundary. QueryMind
              enforces fail-closed AST parsing, explicit human approval, and database-level
              protections before a query ever touches your data.
            </p>

            {/* Pipeline Summary Box */}
            <div className="mt-6 rounded-2xl border border-[#252230] bg-[#111019] p-4">
              <p className="font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-wider text-[#E9A5FF]">
                Enforced Execution Gate
              </p>
              <ol className="mt-3 space-y-2 text-xs text-[#F5F3FF]">
                {[
                  "1. Untrusted AI / Editor SQL Candidate",
                  "2. Dialect AST Parse & Policy Engine",
                  "3. Byte-for-Byte Human Approval Token",
                  "4. Pre-Execution Revalidation & Row Cap",
                ].map((stage) => (
                  <li key={stage} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                    <span>{stage}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {SECURITY_CONTROLS.map((ctrl) => {
              const Icon = ctrl.icon;
              return (
                <div
                  key={ctrl.title}
                  className="rounded-2xl border border-[#252230] bg-[#111019] p-5 transition-colors hover:border-[#8B5CF6]/45"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#252230] bg-[#0B0A10] text-[#A78BFA]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="mt-3.5 font-[var(--font-display)] text-base font-semibold text-[#F5F3FF]">
                    {ctrl.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
                    {ctrl.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
