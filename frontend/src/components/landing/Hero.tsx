import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  Code2,
  Download,
  MessageSquare,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { HeroLightTrail } from "./HeroLightTrail";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const WORKFLOW_CARDS = [
  {
    id: "ask",
    icon: MessageSquare,
    title: "Ask in\nPlain English",
    desktopPos: "md:left-2 md:top-[11%] lg:left-6",
    perspective: "[transform:perspective(900px)_rotateY(14deg)_rotateX(5deg)]",
    delay: 0.16,
  },
  {
    id: "generate",
    icon: Code2,
    title: "Generate\nDialect SQL",
    desktopPos: "md:right-2 md:top-[11%] lg:right-6",
    perspective: "[transform:perspective(900px)_rotateY(-14deg)_rotateX(5deg)]",
    delay: 0.24,
  },
  {
    id: "validate",
    icon: ShieldCheck,
    title: "Validate\n(AST Safety)",
    desktopPos: "md:left-0 md:bottom-[12%] lg:left-3",
    perspective: "[transform:perspective(900px)_rotateY(14deg)_rotateX(-4deg)]",
    delay: 0.32,
  },
  {
    id: "execute",
    icon: PlayCircle,
    title: "Execute\nwith Approval",
    desktopPos: "md:right-0 md:bottom-[12%] lg:right-3",
    perspective: "[transform:perspective(900px)_rotateY(-14deg)_rotateX(-4deg)]",
    delay: 0.4,
  },
];

export function Hero() {
  const { user } = useAuth();
  const heroRef = useRef<HTMLElement>(null);
  const primaryTo = user ? "/workspaces" : "/register";

  return (
    <section
      ref={heroRef}
      id="top"
      className="relative overflow-hidden bg-[#08090B] pb-4 pt-20 sm:pt-24 lg:pb-8"
    >
      <HeroLightTrail heroRef={heroRef} />
      {/* Subtle orbital starfield backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <img
          src="/assets/orbital-hero-backdrop.jpg"
          alt=""
          className="h-full w-full object-cover object-center opacity-55"
          style={{
            maskImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.92) 70%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.92) 70%, transparent 100%)",
          }}
        />
        <div className="starfield-layer hero-starfield-live absolute inset-0" />
      </div>

      <div className="section-container relative z-10 text-center">
        {/* Eyebrow pill badge */}
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-[#101216]/85 px-4 py-1.5 text-[12px] tracking-[0.02em] text-[#D8DCE3] backdrop-blur-sm">
          <Sparkles className="h-3 w-3 text-[#B5BAC3]" />
          <span>The Intelligent Database Workspace</span>
          <Sparkles className="h-3 w-3 text-[#B5BAC3]" />
        </div>

        {/* Keep LCP headline immediately visible (opacity: 1) */}
        <h1 className="mx-auto max-w-4xl text-[2.5rem] font-medium leading-[1.06] tracking-[-0.035em] text-[#F5F6F7] sm:text-6xl lg:text-[4.1rem]">
          Query. Analyze. Execute.
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-[14.5px] font-light leading-relaxed text-[#A8ADB6] sm:text-[16px]">
          Conversational AI for your databases. Connect Oracle or PostgreSQL, ask in plain English,
          generate dialect-accurate SQL, validate safely, and execute with your approval.
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to={primaryTo}
            id="hero-cta-primary"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-6 py-2.5 text-[14px] font-medium text-[#08090B] transition-all duration-200 hover:bg-white sm:w-auto"
          >
            {user ? "Open QueryMind Workspace" : "Try QueryMind AI Free"}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/downloads"
            id="hero-cta-secondary"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.18] bg-[#14171B]/80 px-6 py-2.5 text-[14px] font-normal text-[#F5F6F7] backdrop-blur-md transition-all duration-200 hover:border-white/[0.3] hover:bg-[#1A1D22] sm:w-auto"
          >
            <Download className="h-4 w-4 text-[#B5BAC3]" />
            Download for Desktop
          </Link>
        </div>

        {/* Central Luminous Silver Arc + 3D Intelligence Cube + 4 Perspective Glass Cards */}
        <div className="relative mx-auto mt-3 max-w-[980px] sm:mt-4">
          <div
            className="pointer-events-none absolute inset-x-0 -top-6 bottom-0 overflow-visible"
            aria-hidden="true"
          >
            <div
              className="hero-horizon-breathe absolute left-1/2 top-[12%] h-[340px] w-[min(92vw,760px)] rounded-full"
              style={{
                background:
                  "radial-gradient(ellipse 52% 48% at 50% 42%, rgba(240, 243, 248, 0.22) 0%, rgba(196, 202, 212, 0.08) 46%, transparent 74%)",
              }}
            />
            <div
              className="hero-horizon-crest absolute left-1/2 top-[13%] h-[120px] w-[min(68vw,460px)] rounded-full blur-2xl"
              style={{
                background:
                  "radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255, 255, 255, 0.28) 0%, rgba(215, 220, 228, 0.08) 55%, transparent 80%)",
              }}
            />
            <svg
              viewBox="0 0 1100 320"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="absolute left-1/2 top-[4%] w-[min(115vw,1080px)] -translate-x-1/2 overflow-visible"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="silverArcStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E4E7EC" stopOpacity="0" />
                  <stop offset="18%" stopColor="#E4E7EC" stopOpacity="0.34" />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.96" />
                  <stop offset="82%" stopColor="#E4E7EC" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#E4E7EC" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="horizonPulseStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
                </linearGradient>
                <linearGradient id="silverArcWash" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#F2F4F7" stopOpacity="0.2" />
                  <stop offset="55%" stopColor="#CFD4DC" stopOpacity="0.05" />
                  <stop offset="100%" stopColor="#08090B" stopOpacity="0" />
                </linearGradient>
                <filter id="silverArcBloom" x="-20%" y="-40%" width="140%" height="180%">
                  <feGaussianBlur stdDeviation="8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path d="M 110 290 C 210 25, 890 25, 990 290 Z" fill="url(#silverArcWash)" />
              <path
                d="M 110 290 C 210 25, 890 25, 990 290"
                stroke="url(#silverArcStroke)"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.6"
                filter="url(#silverArcBloom)"
              />
              <path
                d="M 110 290 C 210 25, 890 25, 990 290"
                stroke="url(#silverArcStroke)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              {/* Traveling monochrome light pulses along the horizon rim */}
              <path
                d="M 110 290 C 210 25, 890 25, 990 290"
                pathLength={1000}
                stroke="url(#horizonPulseStroke)"
                strokeWidth="3.2"
                strokeLinecap="round"
                filter="url(#silverArcBloom)"
                className="hero-arc-pulse"
              />
              <path
                d="M 110 290 C 210 25, 890 25, 990 290"
                pathLength={1000}
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="hero-arc-pulse"
              />
              <path
                d="M 110 290 C 210 25, 890 25, 990 290"
                pathLength={1000}
                stroke="url(#horizonPulseStroke)"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.55"
                className="hero-arc-pulse-reverse"
              />
              {/* Subtle secondary inner horizon echo */}
              <path
                d="M 185 302 C 285 112, 815 112, 915 302"
                stroke="url(#silverArcStroke)"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.22"
              />
            </svg>
          </div>

          <div className="relative mx-auto h-[370px] w-full sm:h-[430px] lg:h-[470px]">
            {/* Desktop/tablet perspective-angled frosted glass workflow cards */}
            {WORKFLOW_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.id}
                  data-workflow-card={card.id}
                  initial={{ opacity: 0, y: 18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.7, delay: card.delay, ease: EASE }}
                  className={`pointer-events-auto absolute hidden md:block ${card.desktopPos}`}
                >
                  <div
                    className={`glass-chip flex w-[156px] flex-col items-center justify-center rounded-2xl border-white/[0.18] px-4 py-4 text-center transition-colors duration-300 hover:border-white/[0.3] lg:w-[176px] lg:px-5 lg:py-5 ${card.perspective}`}
                  >
                    <Icon className="mb-2.5 h-6 w-6 text-[#F5F6F7]" strokeWidth={1.65} />
                    <p className="whitespace-pre-line text-[13px] font-normal leading-snug text-[#F5F6F7] lg:text-[13.5px]">
                      {card.title}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Mobile 2x2 stacked workflow cards keeping zero overlap with the 3D cube */}
          <div className="mt-4 grid grid-cols-2 gap-3 md:hidden">
            {WORKFLOW_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={`mobile-${card.id}`}
                  data-workflow-card-mobile={card.id}
                  className="glass-chip flex flex-col items-center rounded-xl border-white/[0.16] px-3 py-3.5 text-center"
                >
                  <Icon className="mb-2 h-5 w-5 text-[#F5F6F7]" strokeWidth={1.65} />
                  <p className="whitespace-pre-line text-[12px] font-normal leading-snug text-[#F5F6F7]">
                    {card.title}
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
