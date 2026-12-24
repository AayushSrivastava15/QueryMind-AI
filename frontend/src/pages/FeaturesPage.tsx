import { Link } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { ArrowRight, Download } from "lucide-react";
import { CompatibilitySection } from "../components/landing/CompatibilitySection";
import { DeploymentSection } from "../components/landing/DeploymentSection";
import { FeaturesSection } from "../components/landing/FeaturesSection";
import { Footer } from "../components/landing/Footer";
import { Navbar } from "../components/landing/Navbar";
import { SecuritySection } from "../components/landing/SecuritySection";
import { WorkflowSection } from "../components/landing/WorkflowSection";
import { WorkspacePreview } from "../components/landing/WorkspacePreview";
import { useAuth } from "../features/auth/AuthContext";
import "../styles/landing.css";

export function FeaturesPage() {
  const { user } = useAuth();

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="qm-landing min-h-screen bg-[#08090B] text-[#F5F6F7]">
        <Navbar />

        <header className="border-b border-white/[0.08] bg-[#0B0D11] pb-16 pt-28 sm:pb-20 sm:pt-32">
          <div className="section-container">
            <span className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-[#737982]">
              Platform Architecture &amp; Capabilities
            </span>
            <h1 className="mt-3 max-w-3xl text-4xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-5xl">
              Engineered for Governed AI Database Workflows.
            </h1>
            <p className="mt-4 max-w-2xl text-base font-light leading-relaxed text-[#A0A4AA]">
              Explore QueryMind AI&apos;s end-to-end architecture—from schema-linked natural
              language generation and SSE activity streaming to the independent dockable SQL IDE.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/downloads"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#F5F6F7] px-6 text-sm font-medium text-[#08090B] transition-colors hover:bg-white"
              >
                <Download className="h-4 w-4" />
                Download Desktop
              </Link>
              <Link
                to={user ? "/workspaces" : "/login"}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/[0.16] bg-[#14171B] px-6 text-sm text-[#F5F6F7] transition-colors hover:border-white/[0.28] hover:bg-[#1A1D22]"
              >
                {user ? "Open Web Workspace" : "Try Web App"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        <main>
          <FeaturesSection />
          <WorkspacePreview />
          <WorkflowSection />
          <SecuritySection />
          <DeploymentSection />
          <CompatibilitySection />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
