import { FinalCtaSection } from "../components/downloads/FinalCtaSection";
import { CoreFeaturesBento } from "../components/features/CoreFeaturesBento";
import { LandingFooter } from "../components/footer/LandingFooter";
import { LandingHero } from "../components/hero/LandingHero";
import { IntegrationsSection } from "../components/integrations/IntegrationsSection";
import { LandingNavbar } from "../components/navigation/LandingNavbar";
import { PlatformsSection } from "../components/platforms/PlatformsSection";
import { WebVsDesktopSection } from "../components/platforms/WebVsDesktopSection";
import { SecurityArchitectureSection } from "../components/security/SecurityArchitectureSection";
import { NaturalLanguageDemo } from "../components/showcase/NaturalLanguageDemo";
import { ProductShowcase } from "../components/showcase/ProductShowcase";
import { TooltipProvider } from "../components/ui/tooltip";

export function LandingPage() {
  return (
    <TooltipProvider>
      <div id="top" className="min-h-screen bg-[#050507] text-[#F5F3FF] selection:bg-[#8B5CF6]/35 selection:text-[#F5F3FF]">
        <LandingNavbar />
        <main>
          <LandingHero />
          <PlatformsSection />
          <ProductShowcase />
          <NaturalLanguageDemo />
          <IntegrationsSection />
          <CoreFeaturesBento />
          <SecurityArchitectureSection />
          <WebVsDesktopSection />
          <FinalCtaSection />
        </main>
        <LandingFooter />
      </div>
    </TooltipProvider>
  );
}
