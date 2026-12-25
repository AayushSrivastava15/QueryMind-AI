import { type RefObject, useEffect, useState } from "react";
import { motion, useMotionValue, useReducedMotion } from "motion/react";

interface Point {
  x: number;
  y: number;
}

interface TrailGeometry {
  vw: number;
  vh: number;
  centerPath: string;
  leftPath: string;
  rightPath: string;
  anchors: { id: string; x: number; y: number; upper: boolean }[];
}

function getCardRect(hero: HTMLElement, id: string): DOMRect | null {
  const desktop = hero.querySelector<HTMLElement>(`[data-workflow-card="${id}"]`);
  if (desktop) {
    const r = desktop.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return r;
  }
  const mobile = hero.querySelector<HTMLElement>(`[data-workflow-card-mobile="${id}"]`);
  if (mobile) {
    const r = mobile.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return r;
  }
  return null;
}

function toInnerAnchor(rect: DOMRect, side: "left" | "right", scrollY: number): Point {
  return {
    x: side === "left" ? rect.right : rect.left,
    y: rect.top + scrollY + rect.height / 2,
  };
}

function buildBranchPath(cx: number, vh: number, lower: Point, upper: Point): string {
  const bottomY = vh + 12;
  const topY = -12;
  const entryMidY = lower.y + (bottomY - lower.y) * 0.42;
  const betweenMidY = (lower.y + upper.y) * 0.5;
  const exitMidY = upper.y * 0.44;
  return [
    `M ${cx.toFixed(1)} ${bottomY.toFixed(1)}`,
    `C ${cx.toFixed(1)} ${entryMidY.toFixed(1)}, ${lower.x.toFixed(1)} ${(lower.y + 72).toFixed(1)}, ${lower.x.toFixed(1)} ${lower.y.toFixed(1)}`,
    `C ${lower.x.toFixed(1)} ${betweenMidY.toFixed(1)}, ${upper.x.toFixed(1)} ${betweenMidY.toFixed(1)}, ${upper.x.toFixed(1)} ${upper.y.toFixed(1)}`,
    `C ${upper.x.toFixed(1)} ${(upper.y - 84).toFixed(1)}, ${cx.toFixed(1)} ${exitMidY.toFixed(1)}, ${cx.toFixed(1)} ${topY.toFixed(1)}`,
  ].join(" ");
}

function getScrollTop(scrollEl: HTMLElement | null): number {
  return Math.max(window.scrollY, scrollEl?.scrollTop ?? 0);
}

function measureTrail(hero: HTMLElement, scrollTop: number): TrailGeometry {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cx = vw / 2;
  const bottomY = vh + 12;
  const topY = -12;

  const centerPath = `M ${cx.toFixed(1)} ${bottomY.toFixed(1)} L ${cx.toFixed(1)} ${topY.toFixed(1)}`;

  const askRect = getCardRect(hero, "ask");
  const generateRect = getCardRect(hero, "generate");
  const validateRect = getCardRect(hero, "validate");
  const executeRect = getCardRect(hero, "execute");

  if (!askRect || !generateRect || !validateRect || !executeRect) {
    return {
      vw,
      vh,
      centerPath,
      leftPath: centerPath,
      rightPath: centerPath,
      anchors: [],
    };
  }

  const askPt = toInnerAnchor(askRect, "left", scrollTop);
  const validatePt = toInnerAnchor(validateRect, "left", scrollTop);
  const generatePt = toInnerAnchor(generateRect, "right", scrollTop);
  const executePt = toInnerAnchor(executeRect, "right", scrollTop);

  return {
    vw,
    vh,
    centerPath,
    leftPath: buildBranchPath(cx, vh, validatePt, askPt),
    rightPath: buildBranchPath(cx, vh, executePt, generatePt),
    anchors: [
      { id: "validate", x: validatePt.x, y: validatePt.y, upper: false },
      { id: "execute", x: executePt.x, y: executePt.y, upper: false },
      { id: "ask", x: askPt.x, y: askPt.y, upper: true },
      { id: "generate", x: generatePt.x, y: generatePt.y, upper: true },
    ],
  };
}

export function HeroLightTrail({ heroRef }: { heroRef: RefObject<HTMLElement | null> }) {
  const prefersReducedMotion = useReducedMotion();
  const opacity = useMotionValue(1);
  const [geometry, setGeometry] = useState<TrailGeometry | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || typeof window === "undefined") return;
    const hero = heroRef.current;
    if (!hero) return;

    const scrollEl = hero.closest<HTMLElement>("[data-app-scroll-container]");

    const syncScrollOpacity = () => {
      const scrolled = getScrollTop(scrollEl);
      opacity.set(Math.max(0, Math.min(1, 1 - scrolled / 90)));
    };

    let rafId = 0;
    const update = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!heroRef.current) return;
        setGeometry(measureTrail(heroRef.current, getScrollTop(scrollEl)));
        syncScrollOpacity();
      });
    };

    syncScrollOpacity();
    update();
    // Re-measure once after entrance card animations settle so anchors align with final edges.
    const settleTimer = window.setTimeout(update, 650);

    window.addEventListener("scroll", syncScrollOpacity, { passive: true, capture: true });
    scrollEl?.addEventListener("scroll", syncScrollOpacity, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(update);
      observer.observe(hero);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener("scroll", syncScrollOpacity, { capture: true });
      scrollEl?.removeEventListener("scroll", syncScrollOpacity);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [heroRef, opacity, prefersReducedMotion]);

  if (prefersReducedMotion || !geometry) {
    return null;
  }

  const { vw, vh, centerPath, leftPath, rightPath, anchors } = geometry;

  return (
    <motion.div
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none fixed inset-0 z-20 mix-blend-screen"
    >
      <svg
        width={vw}
        height={vh}
        viewBox={`0 0 ${vw} ${vh}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-full w-full"
      >
        <defs>
          {/* Keep the beam understated as it glides past the headline and CTA */}
          <linearGradient id="heroTrailVerticalFade" x1="0" y1={vh} x2="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="28%" stopColor="#E4E7EC" stopOpacity="0.52" />
            <stop offset="62%" stopColor="#DCE3F0" stopOpacity="0.34" />
            <stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.24" />
          </linearGradient>

          <linearGradient id="heroTrailPulseFade" x1="0" y1={vh} x2="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="36%" stopColor="#F5F7FA" stopOpacity="0.95" />
            <stop offset="68%" stopColor="#E4EAF5" stopOpacity="0.58" />
            <stop offset="84%" stopColor="#FFFFFF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.52" />
          </linearGradient>

          <filter id="heroTrailSoftGlow" x="-15%" y="-10%" width="130%" height="120%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Faint static structural rails linking viewport edges to the workflow card cluster */}
        <path
          d={centerPath}
          stroke="url(#heroTrailVerticalFade)"
          strokeWidth="1"
          strokeOpacity="0.16"
        />
        <path
          d={leftPath}
          stroke="url(#heroTrailVerticalFade)"
          strokeWidth="1"
          strokeOpacity="0.2"
        />
        <path
          d={rightPath}
          stroke="url(#heroTrailVerticalFade)"
          strokeWidth="1"
          strokeOpacity="0.2"
        />

        {/* Continuous upward-flowing glowing streams */}
        <path
          d={centerPath}
          pathLength={1000}
          stroke="url(#heroTrailPulseFade)"
          strokeWidth="1.2"
          strokeLinecap="round"
          filter="url(#heroTrailSoftGlow)"
          className="hero-trail-stream"
        />
        <path
          d={leftPath}
          pathLength={1000}
          stroke="url(#heroTrailPulseFade)"
          strokeWidth="1.35"
          strokeLinecap="round"
          filter="url(#heroTrailSoftGlow)"
          className="hero-trail-stream-branch"
        />
        <path
          d={rightPath}
          pathLength={1000}
          stroke="url(#heroTrailPulseFade)"
          strokeWidth="1.35"
          strokeLinecap="round"
          filter="url(#heroTrailSoftGlow)"
          className="hero-trail-stream-branch"
        />

        {/* Subtle contact glints where the branches kiss the card edges */}
        {anchors.map((anchor) => (
          <circle
            key={anchor.id}
            cx={anchor.x}
            cy={anchor.y}
            r="2.2"
            fill="#F5F7FA"
            filter="url(#heroTrailSoftGlow)"
            className={anchor.upper ? "hero-trail-node-upper" : "hero-trail-node"}
          />
        ))}
      </svg>
    </motion.div>
  );
}
