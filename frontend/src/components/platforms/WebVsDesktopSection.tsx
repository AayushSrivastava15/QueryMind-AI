import { Link } from "react-router-dom";
import { ArrowRight, Check, Cpu, Globe, KeyRound, Laptop, Sparkles } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";

const COMPARISON_ROWS = [
  {
    capability: "AI Chat, SSE Streaming & Live Activity Timeline",
    web: "Included",
    desktop: "Included",
  },
  {
    capability: "Independent Dockable Multi-Tab SQL Workspace",
    web: "Included",
    desktop: "Included",
  },
  {
    capability: "AST SQL Validation & Human Approval Gate",
    web: "Included",
    desktop: "Included",
  },
  {
    capability: "Remote / Network-Accessible Oracle & PostgreSQL",
    web: "Supported",
    desktop: "Supported",
  },
  {
    capability: "Localhost / Private Machine Databases (127.0.0.1)",
    web: "Requires network tunnel",
    desktop: "Direct native connection",
  },
  {
    capability: "Local AI Auto-Discovery (Ollama & LM Studio)",
    web: "Cloud & BYOK modes",
    desktop: "Local AI + Cloud + BYOK",
  },
] as const;

export function WebVsDesktopSection() {
  const { user } = useAuth();

  return (
    <>
      {/* Web vs Desktop Architecture */}
      <section id="web-vs-desktop" className="border-b border-[#252230] bg-[#0B0A10] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#E9A5FF]">
              Unified Architecture
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
              Built for the people who work with data.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              One core QueryMind AI experience across browser and native desktop—with desktop
              unlocking direct `localhost` database access and local loopback AI models.
            </p>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-[#252230] bg-[#111019]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#252230] bg-[#050507]">
                    <th className="px-5 py-4 font-semibold text-[#F5F3FF]">Capability</th>
                    <th className="px-5 py-4 font-semibold text-[#A78BFA]">
                      <span className="inline-flex items-center gap-2">
                        <Globe className="h-4 w-4" />
                        QueryMind Web
                      </span>
                    </th>
                    <th className="px-5 py-4 font-semibold text-[#E9A5FF]">
                      <span className="inline-flex items-center gap-2">
                        <Laptop className="h-4 w-4" />
                        QueryMind Desktop (Win / macOS)
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252230]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.capability} className="hover:bg-white/[0.015]">
                      <td className="px-5 py-3.5 font-medium text-[#F5F3FF]">{row.capability}</td>
                      <td className="px-5 py-3.5 text-[#A1A1AA]">{row.web}</td>
                      <td className="px-5 py-3.5 text-[#F5F3FF]">{row.desktop}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Deployment & Inference Access Modes (#pricing anchor) */}
      <section id="pricing" className="border-b border-[#252230] bg-[#050507] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#A78BFA]">
              Flexible Inference Modes
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
              Choose how your AI inference runs.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              Start immediately in the browser, connect your own encrypted provider credentials, or
              run inference locally on your own workstation with Desktop.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: Sparkles,
                tag: "Web & Desktop",
                title: "QueryMind Managed Mode",
                subtitle: "Server-managed provider configuration",
                points: [
                  "Zero provider key setup required to start",
                  "Full AST SQL governance & human approval workflow",
                  "Dockable SQL Workspace, exports & session history",
                ],
                ctaLabel: user ? "Open Web Workspace" : "Start on Web",
                ctaTo: user ? "/workspaces" : "/login?mode=signup",
                primary: false,
              },
              {
                icon: KeyRound,
                tag: "Recommended for Teams",
                title: "Bring Your Own Key (BYOK)",
                subtitle: "Direct Gemini & OpenAI-compatible billing control",
                points: [
                  "AES-GCM encrypted key vault with key rotation & revocation",
                  "Immutable per-key inference latency & usage audit history",
                  "No silent fallback when switching provider configurations",
                ],
                ctaLabel: user ? "Configure API Keys" : "Get Started with BYOK",
                ctaTo: user ? "/workspaces" : "/login?mode=signup",
                primary: true,
              },
              {
                icon: Cpu,
                tag: "Desktop Exclusive",
                title: "Local AI Workstation",
                subtitle: "Ollama & LM Studio on 127.0.0.1",
                points: [
                  "Zero external AI network transmission for schema context",
                  "One-click local model discovery inside Query Studio",
                  "Direct connectivity to local Oracle & PostgreSQL instances",
                ],
                ctaLabel: "Download Desktop",
                ctaTo: "/downloads",
                primary: false,
              },
            ].map((tier) => {
              const Icon = tier.icon;
              return (
                <div
                  key={tier.title}
                  className={`flex flex-col justify-between rounded-2xl border p-6 ${
                    tier.primary
                      ? "border-[#8B5CF6]/70 bg-[#111019] shadow-[0_0_44px_rgba(139,92,246,0.16)]"
                      : "border-[#252230] bg-[#0B0A10]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#252230] bg-[#111019] text-[#A78BFA]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="rounded-full border border-[#252230] bg-[#111019] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[#E9A5FF]">
                        {tier.tag}
                      </span>
                    </div>

                    <h3 className="mt-5 font-[var(--font-display)] text-xl font-semibold text-[#F5F3FF]">
                      {tier.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#A1A1AA]">{tier.subtitle}</p>

                    <ul className="mt-5 space-y-2.5 text-xs text-[#A1A1AA]">
                      {tier.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={tier.ctaTo}
                    className={`mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
                      tier.primary
                        ? "bg-[#8B5CF6] text-white shadow-[0_0_24px_rgba(139,92,246,0.35)] hover:bg-[#7C3AED]"
                        : "border border-[#252230] bg-[#111019] text-[#F5F3FF] hover:border-[#8B5CF6]/55"
                    }`}
                  >
                    <span>{tier.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
