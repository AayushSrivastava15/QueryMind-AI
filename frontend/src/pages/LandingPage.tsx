import { Footer } from "../components/layout/Footer";
import { Navbar } from "../components/layout/Navbar";
import { DatabaseStrip } from "../components/sections/DatabaseStrip";
import { DeveloperSection } from "../components/sections/DeveloperSection";
import { Features } from "../components/sections/Features";
import { FinalCTA } from "../components/sections/FinalCTA";
import { Hero } from "../components/sections/Hero";
import { HowItWorks } from "../components/sections/HowItWorks";
import { InteractiveDemo } from "../components/sections/InteractiveDemo";
import { ProblemSolution } from "../components/sections/ProblemSolution";
import { Security } from "../components/sections/Security";
import { TooltipProvider } from "../components/ui/tooltip";

export function LandingPage() {
  return (
    <TooltipProvider>
      <div id="top" className="min-h-screen bg-[#080B12] text-[#F5F7FF]">
        <Navbar />
        <main>
          <Hero />
          <DatabaseStrip />
          <ProblemSolution />
          <Features />
          <HowItWorks />
          <InteractiveDemo />
          <Security />
          <DeveloperSection />
          <FinalCTA />
        </main>
        <Footer />
      </div>
    </TooltipProvider>
  );
}
