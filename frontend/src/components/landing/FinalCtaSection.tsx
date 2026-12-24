import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function FinalCtaSection() {
  const { user } = useAuth();
  const startTo = user ? "/workspaces" : "/login?mode=signup";

  return (
    <section
      id="docs"
      className="silver-hairline-top relative overflow-hidden bg-[#08090B] py-24 sm:py-32"
    >
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-hidden="true"
      >
        <img
          src="/assets/smoked-glass-cube.jpg"
          alt=""
          loading="lazy"
          className="h-[540px] w-[540px] object-contain opacity-[0.26] sm:h-[660px] sm:w-[660px]"
          style={{
            maskImage: "radial-gradient(circle at center, black 28%, transparent 72%)",
            WebkitMaskImage: "radial-gradient(circle at center, black 28%, transparent 72%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at center, rgba(220,230,255,0.08) 0%, rgba(8,9,11,0.55) 45%, #08090B 78%)",
          }}
        />
      </div>

      <div className="section-container relative z-10 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: EASE }}
        >
          <h2 className="mx-auto max-w-3xl text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-5xl">
            Your database. Your intelligence. Your control.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] font-light text-[#A0A4AA] sm:text-[17px]">
            Start querying your databases with natural language.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to={startTo}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-6 py-3 text-[14px] font-medium text-[#08090B] transition-colors hover:bg-white sm:w-auto"
            >
              {user ? "Open Workspace" : "Get Started"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/features"
              className="inline-flex w-full items-center justify-center rounded-full border border-white/[0.16] bg-[#14171B]/80 px-6 py-3 text-[14px] text-[#F5F6F7] backdrop-blur-md transition-colors hover:border-white/[0.28] hover:bg-[#1A1D22] sm:w-auto"
            >
              Explore Capabilities
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
