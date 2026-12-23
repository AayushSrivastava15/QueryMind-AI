import { Link } from "react-router-dom";
import { ArrowRight, Download } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { IntelligenceCoreFallback } from "../3d/IntelligenceCoreFallback";

export function FinalCtaSection() {
  const { user } = useAuth();

  return (
    <section className="relative overflow-hidden border-b border-[#252230] bg-[#050507] py-24 sm:py-32">
      {/* Dramatic controlled Royal Purple radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 60% at 50% 50%, rgba(139,92,246,0.22) 0%, rgba(91,33,182,0.10) 45%, rgba(5,5,7,0) 78%)",
        }}
      />

      <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        <div className="mx-auto mb-6 h-40 w-40">
          <IntelligenceCoreFallback compact />
        </div>

        <h2 className="font-[var(--font-display)] text-4xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl">
          Your Data Has More to Say.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#A1A1AA] sm:text-lg">
          Connect your databases. Ask better questions. Discover what your data is telling you.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
          <Link
            to="/downloads"
            className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#8B5CF6] px-7 text-sm font-semibold text-white shadow-[0_0_40px_rgba(139,92,246,0.45)] transition-all hover:bg-[#7C3AED] sm:w-auto"
          >
            <Download className="h-4 w-4" />
            <span>Download QueryMind Desktop</span>
          </Link>

          <Link
            to={user ? "/workspaces" : "/login"}
            className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#252230] bg-[#111019] px-7 text-sm font-semibold text-[#F5F3FF] transition-colors hover:border-[#8B5CF6]/55 hover:bg-[#171524] sm:w-auto"
          >
            <span>{user ? "Open QueryMind Web" : "Try QueryMind Web"}</span>
            <ArrowRight className="h-4 w-4 text-[#A78BFA]" />
          </Link>
        </div>
      </div>
    </section>
  );
}
