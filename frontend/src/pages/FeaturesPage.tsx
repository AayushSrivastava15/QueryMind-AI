import { Link } from "react-router-dom";
import { ArrowRight, Download } from "lucide-react";
import { CoreFeaturesBento } from "../components/features/CoreFeaturesBento";
import { LandingFooter } from "../components/footer/LandingFooter";
import { IntegrationsSection } from "../components/integrations/IntegrationsSection";
import { LandingNavbar } from "../components/navigation/LandingNavbar";
import { WebVsDesktopSection } from "../components/platforms/WebVsDesktopSection";
import { SecurityArchitectureSection } from "../components/security/SecurityArchitectureSection";
import { ProductShowcase } from "../components/showcase/ProductShowcase";
import { useAuth } from "../features/auth/AuthContext";

export function FeaturesPage() {
  const { user } = useAuth();

  return (
    <div id="top" className="min-h-screen bg-[#050507] text-[#F5F3FF]">
      <LandingNavbar />

      <header className="border-b border-[#252230] bg-[#0B0A10] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#E9A5FF]">
            Platform Architecture &amp; Capabilities
          </span>
          <h1 className="mt-3 max-w-3xl font-[var(--font-display)] text-4xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl">
            Engineered for Governed AI Database Workflows.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#A1A1AA]">
            Explore QueryMind AI&apos;s end-to-end architecture—from schema-linked natural language
            generation and SSE activity streaming to the independent dockable SQL IDE.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/downloads"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
            >
              <Download className="h-4 w-4" />
              Download Desktop
            </Link>
            <Link
              to={user ? "/workspaces" : "/login"}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#252230] bg-[#111019] px-5 text-xs font-semibold text-[#F5F3FF] hover:border-[#8B5CF6]/55"
            >
              {user ? "Open Web Workspace" : "Try Web App"}
              <ArrowRight className="h-4 w-4 text-[#A78BFA]" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <CoreFeaturesBento />
        <ProductShowcase />
        <IntegrationsSection />
        <SecurityArchitectureSection />
        <WebVsDesktopSection />
      </main>

      <LandingFooter />
    </div>
  );
}
