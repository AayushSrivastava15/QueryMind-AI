import { Link } from "react-router-dom";
import { ArrowRight, Download, Globe, Laptop, Monitor } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { usePlatform } from "../../hooks/usePlatform";
import { IntelligenceCoreCanvas } from "../3d/IntelligenceCoreCanvas";

export function LandingHero() {
  const { user } = useAuth();
  const { recommended, detectedOsLabel } = usePlatform();

  const downloadCtaLabel =
    recommended === "windows"
      ? "Download for Windows"
      : recommended === "macos"
        ? "Download for macOS"
        : "Download Desktop";

  return (
    <section className="relative overflow-hidden border-b border-[#252230] bg-[#050507] pt-8 pb-16 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28">
      {/* Controlled Royal Purple top spotlight & fine architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 46% at 68% 36%, rgba(139,92,246,0.16) 0%, rgba(91,33,182,0.08) 42%, rgba(5,5,7,0) 76%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #252230 1px, transparent 1px), linear-gradient(to bottom, #252230 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(ellipse 75% 65% at 50% 42%, black 25%, transparent 80%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 65% at 50% 42%, black 25%, transparent 80%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Editorial Column — LCP elements immediately visible at opacity: 1 */}
          <div className="lg:col-span-6 xl:col-span-6">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#252230] bg-[#111019]/90 px-3.5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E9A5FF] shadow-[0_0_10px_#E9A5FF]" />
              <span className="font-[var(--font-mono)] text-[11px] font-semibold tracking-[0.18em] uppercase text-[#A78BFA]">
                INTELLIGENCE FOR YOUR DATA
              </span>
            </div>

            <h1 className="mt-6 font-[var(--font-display)] text-4xl font-bold tracking-[-0.03em] leading-[1.06] text-[#F5F3FF] sm:text-5xl lg:text-[3.65rem] xl:text-[4rem]">
              <span className="block">Your Database.</span>
              <span className="block">Your Language.</span>
              <span
                className="block bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    "linear-gradient(95deg, #F5F3FF 0%, #E9A5FF 48%, #8B5CF6 100%)",
                }}
              >
                Your Intelligence.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#A1A1AA] sm:text-lg">
              Connect your databases, ask questions in natural language, generate SQL and
              transform raw data into meaningful insights.
            </p>

            {/* Primary & Secondary CTAs — Desktop and Web receive equal prominence */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                to="/downloads"
                title={`Detected OS: ${detectedOsLabel}`}
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-[#8B5CF6] px-6 text-sm font-semibold text-white shadow-[0_0_36px_rgba(139,92,246,0.42)] transition-all hover:bg-[#7C3AED] hover:shadow-[0_0_44px_rgba(167,139,250,0.52)]"
              >
                <Download className="h-4 w-4" />
                <span>{downloadCtaLabel}</span>
              </Link>

              <Link
                to={user ? "/workspaces" : "/login"}
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-[#252230] bg-[#111019] px-6 text-sm font-semibold text-[#F5F3FF] transition-colors hover:border-[#8B5CF6]/55 hover:bg-[#161422]"
              >
                <span>{user ? "Open Web Workspace" : "Try Web App"}</span>
                <ArrowRight className="h-4 w-4 text-[#A78BFA]" />
              </Link>
            </div>

            {/* Platform compatibility statement */}
            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#252230]/80 pt-5 text-xs text-[#A1A1AA]">
              <span className="font-medium text-[#F5F3FF]/90">
                Available on Windows, macOS and Web.
              </span>
              <span className="inline-flex items-center gap-3.5 text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1.5">
                  <Monitor className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Windows .exe</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Laptop className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>macOS .dmg</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#E9A5FF]" />
                  <span>Browser IDE</span>
                </span>
              </span>
            </div>
          </div>

          {/* Right 3D Signature Monolith */}
          <div className="relative h-[340px] w-full sm:h-[430px] lg:col-span-6 lg:h-[520px] xl:col-span-6">
            <IntelligenceCoreCanvas />
          </div>
        </div>
      </div>
    </section>
  );
}
