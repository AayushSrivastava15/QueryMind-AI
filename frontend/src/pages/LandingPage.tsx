import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { CompatibilitySection } from "../components/landing/CompatibilitySection";
import { DeploymentSection } from "../components/landing/DeploymentSection";
import { DesktopSection } from "../components/landing/DesktopSection";
import { FeaturesSection } from "../components/landing/FeaturesSection";
import { FinalCtaSection } from "../components/landing/FinalCtaSection";
import { Footer } from "../components/landing/Footer";
import { Hero } from "../components/landing/Hero";
import { Navbar } from "../components/landing/Navbar";
import { PricingSection } from "../components/landing/PricingSection";
import { SecuritySection } from "../components/landing/SecuritySection";
import { WorkflowSection } from "../components/landing/WorkflowSection";
import { WorkspacePreview } from "../components/landing/WorkspacePreview";
import "../styles/landing.css";

export function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace("#", "");
    const timer = window.setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [hash]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="qm-landing min-h-screen bg-[#08090B] text-[#F5F6F7] selection:bg-white/20 selection:text-white">
        <Navbar />
        <main>
          <Hero />
          <WorkspacePreview />
          <FeaturesSection />
          <WorkflowSection />
          <SecuritySection />
          <DeploymentSection />
          <CompatibilitySection />
          <DesktopSection />
          <PricingSection />
          <FinalCtaSection />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
