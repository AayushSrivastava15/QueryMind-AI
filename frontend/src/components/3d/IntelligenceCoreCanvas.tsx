import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { IntelligenceCoreFallback } from "./IntelligenceCoreFallback";

const LazyIntelligenceCoreScene = lazy(() => import("./IntelligenceCoreScene"));

function detectWebGlSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (!("WebGLRenderingContext" in window)) {
    return false;
  }
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function IntelligenceCoreCanvas({ compact = false }: { compact?: boolean }) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [mount3d, setMount3d] = useState(false);
  const [webGlReady, setWebGlReady] = useState(false);

  useEffect(() => {
    const supported = detectWebGlSupport();
    setWebGlReady(supported);
    if (!supported) return;

    // Defer Three.js initialization off the initial LCP paint frame
    let cancelled = false;
    const idleCb =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => {
            if (!cancelled) setMount3d(true);
          }, { timeout: 450 })
        : window.setTimeout(() => {
            if (!cancelled) setMount3d(true);
          }, 80);

    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function" && typeof idleCb === "number") {
        window.cancelIdleCallback(idleCb);
      } else {
        window.clearTimeout(idleCb as number);
      }
    };
  }, []);

  const fallback = <IntelligenceCoreFallback compact={compact} />;

  return (
    <div className="relative h-full w-full">
      {/* Controlled royal purple light beam behind the 3D monolith */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 58% 54% at 54% 48%, rgba(139,92,246,0.28) 0%, rgba(91,33,182,0.14) 44%, rgba(5,5,7,0) 76%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[12%] h-[76%] w-28 -translate-x-1/2 -rotate-[22deg] rounded-full opacity-50 blur-3xl"
        style={{
          background:
            "linear-gradient(180deg, rgba(233,165,255,0.42) 0%, rgba(139,92,246,0.24) 52%, rgba(91,33,182,0) 100%)",
        }}
      />

      {!webGlReady || !mount3d ? (
        fallback
      ) : (
        <SceneErrorBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <LazyIntelligenceCoreScene reducedMotion={prefersReducedMotion} />
          </Suspense>
        </SceneErrorBoundary>
      )}

      {/* Subtle floating SQL & schema telemetry fragments around the monolith */}
      {!compact ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-2 top-[16%] hidden rounded-full border border-[#252230] bg-[#111019]/85 px-3 py-1 font-[var(--font-mono)] text-[11px] text-[#A78BFA] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md sm:flex items-center gap-1.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#E9A5FF]" />
            <span>SELECT · AST VERIFIED</span>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-[24%] hidden rounded-full border border-[#252230] bg-[#111019]/85 px-3 py-1 font-[var(--font-mono)] text-[11px] text-[#F5F3FF]/85 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md lg:flex items-center gap-1.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
            <span>ORACLE · POSTGRESQL</span>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[14%] left-[10%] hidden rounded-full border border-[#252230] bg-[#111019]/85 px-3 py-1 font-[var(--font-mono)] text-[11px] text-[#A1A1AA] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md md:flex items-center gap-1.5"
          >
            <span className="text-[#E9A5FF]">GROUP BY</span>
            <span>department_id</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
