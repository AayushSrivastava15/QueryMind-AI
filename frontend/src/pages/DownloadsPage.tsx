import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  getGithubReleasesPageUrl,
  PLATFORMS,
  PLATFORM_ORDER,
  type PlatformId,
} from "../config/platforms";
import { useAuth } from "../features/auth/AuthContext";
import { usePlatform } from "../hooks/usePlatform";
import { useReleases } from "../hooks/useReleases";
import { AppleIcon, WindowsIcon } from "../components/landing/BrandLogo";
import { Footer } from "../components/landing/Footer";
import { Navbar } from "../components/landing/Navbar";
import { Skeleton } from "../components/ui/skeleton";
import "../styles/landing.css";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function PlatformCardIcon({ id, className = "h-4 w-4 text-[#F5F6F7]" }: { id: PlatformId; className?: string }) {
  if (id === "windows") return <WindowsIcon className={className} />;
  if (id === "macos") return <AppleIcon className={className} />;
  return <Globe className={className} />;
}

/**
 * Centered animated QueryMind logo emblem framed by slow-spinning orbital neon rings.
 */
function AnimatedDownloadLogo() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="relative mx-auto flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
      {/* Ambient orbital glow */}
      <div
        aria-hidden="true"
        className="auth-arch-glow pointer-events-none absolute inset-0 rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(125,211,252,0.28) 0%, rgba(165,180,252,0.12) 48%, transparent 74%)",
        }}
      />

      {/* Concentric animated neon rings */}
      <svg
        viewBox="0 0 160 160"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="qm-dl-ring-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(125,211,252,0.85)" />
            <stop offset="50%" stopColor="rgba(226,236,255,0.15)" />
            <stop offset="100%" stopColor="rgba(165,180,252,0.85)" />
          </linearGradient>
          <linearGradient id="qm-dl-ring-b" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(226,236,255,0.65)" />
            <stop offset="60%" stopColor="rgba(125,211,252,0.08)" />
            <stop offset="100%" stopColor="rgba(226,236,255,0.0)" />
          </linearGradient>
        </defs>

        <circle cx="80" cy="80" r="72" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <g className={prefersReducedMotion ? undefined : "download-orbit-spin"}>
          <circle
            cx="80"
            cy="80"
            r="72"
            stroke="url(#qm-dl-ring-a)"
            strokeWidth="1.5"
            strokeDasharray="110 342"
            strokeLinecap="round"
          />
          <circle cx="80" cy="8" r="2.2" fill="#BAE6FD" />
        </g>

        <circle cx="80" cy="80" r="56" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
        <g className={prefersReducedMotion ? undefined : "download-orbit-spin-reverse"}>
          <circle
            cx="80"
            cy="80"
            r="56"
            stroke="url(#qm-dl-ring-b)"
            strokeWidth="1.25"
            strokeDasharray="84 268"
            strokeLinecap="round"
          />
          <circle cx="136" cy="80" r="1.8" fill="#E0E7FF" />
        </g>
      </svg>

      {/* Center glassmorphic logo tile */}
      <motion.div
        initial={prefersReducedMotion ? false : { scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.55, ease: EASE }}
        className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-white/[0.18] shadow-[0_20px_50px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-xl sm:h-[88px] sm:w-[88px]"
        style={{
          background:
            "linear-gradient(155deg, rgba(30,35,44,0.92) 0%, rgba(12,14,19,0.96) 100%)",
        }}
      >
        <motion.svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="h-10 w-10 text-[#F5F6F7] sm:h-11 sm:w-11"
          animate={prefersReducedMotion ? undefined : { y: [0, -2.5, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M12 2.2 20.5 7.1v9.8L12 21.8 3.5 16.9V7.1L12 2.2Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M12 2.2v9.8m0 0 8.5-4.9M12 12 3.5 7.1M12 12v9.8"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeOpacity="0.6"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="#BAE6FD" />
        </motion.svg>
      </motion.div>
    </div>
  );
}

export function DownloadsPage() {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const { recommended, detectedOsLabel, selectedPlatform, setSelectedPlatform } = usePlatform();
  const { release, loading, error, refresh } = useReleases();
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  const handleCopySha = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(sha);
      window.setTimeout(() => setCopiedSha((prev) => (prev === sha ? null : prev)), 1600);
    } catch {
      setCopiedSha(null);
    }
  };

  const activeSpec = PLATFORMS[selectedPlatform];
  const activeAsset =
    selectedPlatform === "windows"
      ? release?.windows ?? null
      : selectedPlatform === "macos"
        ? release?.macos ?? null
        : null;

  return (
    <div
      id="top"
      className="qm-landing relative min-h-screen overflow-hidden bg-[#08090B] text-[#F5F6F7] selection:bg-white/20 selection:text-white"
    >
      <Navbar />

      {/* Orbital backdrop + subtle neon edge horizon */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden" aria-hidden="true">
        <div
          className="absolute left-1/2 top-[-140px] h-[440px] w-[min(96vw,1040px)] -translate-x-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(ellipse 52% 48% at 50% 42%, rgba(186,230,253,0.14) 0%, rgba(165,180,252,0.06) 46%, transparent 76%)",
          }}
        />
        <div className="starfield-layer absolute inset-0 opacity-75" />
      </div>

      <main className="section-container relative z-10 pb-24 pt-28 sm:pb-32 sm:pt-32">
        {/* Centered Download CTA Hero with Animated Logo */}
        <section className="mx-auto max-w-3xl text-center">
          <AnimatedDownloadLogo />

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-[#101216]/85 px-4 py-1.5 text-[12px] tracking-[0.02em] text-[#D8DCE3] backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-sky-300" />
            <span>Detected Environment: {detectedOsLabel}</span>
          </div>

          <motion.h1
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="mt-5 text-4xl font-medium leading-[1.06] tracking-[-0.035em] text-[#F5F6F7] sm:text-5xl lg:text-[3.4rem]"
          >
            Download{" "}
            <span className="bg-gradient-to-r from-[#F5F6F7] via-[#BAE6FD] to-[#C7D2FE] bg-clip-text text-transparent">
              QueryMind AI
            </span>
          </motion.h1>

          <p className="mx-auto mt-4 max-w-2xl text-[15px] font-light leading-relaxed text-[#A0A4AA] sm:text-[16px]">
            Install QueryMind Desktop on Windows (
            <code className="rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[13px] text-[#E5E7EB]">
              .exe
            </code>
            ) or macOS (
            <code className="rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[13px] text-[#E5E7EB]">
              .dmg
            </code>
            ) for native local database connectivity and local AI models, or launch the web
            workspace instantly.
          </p>

          {/* Primary Hero CTA Row */}
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {selectedPlatform === "web" ? (
              <Link
                to={user ? "/workspaces" : "/login"}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-6 text-[13.5px] font-medium text-[#08090B] transition-colors hover:bg-white sm:w-auto"
              >
                <Globe className="h-4 w-4" />
                <span>{user ? "Open Web Workspace" : "Launch Web Application"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : activeAsset ? (
              <a
                href={activeAsset.downloadUrl}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-6 text-[13.5px] font-medium text-[#08090B] transition-colors hover:bg-white sm:w-auto"
              >
                <Download className="h-4 w-4" />
                <span>
                  Download for {activeSpec.name} ({activeSpec.fileExtension})
                </span>
              </a>
            ) : (
              <Link
                to={user ? "/workspaces" : "/register"}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-6 text-[13.5px] font-medium text-[#08090B] transition-colors hover:bg-white sm:w-auto"
              >
                <span>{user ? "Open Web Workspace" : "Launch Web App"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}

            <a
              href={getGithubReleasesPageUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/[0.16] bg-[#14171B]/80 px-6 text-[13.5px] font-medium text-[#F5F6F7] backdrop-blur-md transition-colors hover:border-white/[0.28] hover:bg-[#1A1D22] sm:w-auto"
            >
              <span>GitHub Releases</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#A0A4AA]" />
            </a>
          </div>

          {/* Segmented Platform Switcher Pill */}
          <div className="mt-8 inline-flex items-center rounded-full border border-white/[0.1] bg-[#101216]/90 p-1 backdrop-blur-md">
            {PLATFORM_ORDER.map((id) => {
              const spec = PLATFORMS[id];
              const isSelected = selectedPlatform === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedPlatform(id)}
                  className={`relative z-10 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    isSelected ? "text-[#08090B]" : "text-[#A0A4AA] hover:text-[#F5F6F7]"
                  }`}
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="download-platform-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 -z-10 rounded-full bg-[#F5F6F7]"
                    />
                  ) : null}
                  <PlatformCardIcon
                    id={id}
                    className={`h-3.5 w-3.5 ${isSelected ? "text-[#08090B]" : "text-[#A0A4AA]"}`}
                  />
                  <span>{spec.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Release Telemetry Strip */}
        <div className="surface-card mx-auto mt-10 max-w-5xl rounded-2xl px-5 py-4">
          {loading ? (
            <div className="space-y-2" role="status" aria-busy="true">
              <Skeleton className="h-4 w-56 bg-white/[0.08]" />
              <Skeleton className="h-4 w-96 max-w-full bg-white/[0.06]" />
            </div>
          ) : error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
              <span className="inline-flex items-center gap-2 text-amber-200/90">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Could not reach GitHub Releases API ({error})</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={refresh}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.03] px-3.5 py-1.5 text-[12px] font-medium text-[#F5F6F7] transition-colors hover:border-white/[0.26] hover:bg-white/[0.08]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#A0A4AA]" />
                  Retry
                </button>
                <a
                  href={getGithubReleasesPageUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F6F7] px-3.5 py-1.5 text-[12px] font-medium text-[#08090B] transition-colors hover:bg-white"
                >
                  Open GitHub Releases
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : release?.availability === "available" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 font-mono text-[11.5px] font-medium text-emerald-300">
                  Latest Release: {release.version}
                </span>
                {release.publishedAt ? (
                  <span className="inline-flex items-center gap-1.5 text-[#A0A4AA]">
                    <Calendar className="h-3.5 w-3.5 text-[#737982]" />
                    Published{" "}
                    {new Date(release.publishedAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                ) : null}
              </div>
              <a
                href={release.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#D8DCE3] transition-colors hover:text-white"
              >
                View on GitHub Releases
                <ExternalLink className="h-3.5 w-3.5 text-[#737982]" />
              </a>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 text-[13px]">
              <div className="space-y-0.5">
                <p className="font-medium text-[#F5F6F7]">
                  Desktop installers have not been tagged on GitHub Releases yet.
                </p>
                <p className="font-light text-[#A0A4AA]">
                  QueryMind never shows fake download links or simulated binaries. Use QueryMind Web
                  immediately below, or inspect the repository release feed directly.
                </p>
              </div>
              <a
                href={getGithubReleasesPageUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.03] px-4 py-2 text-[12px] font-medium text-[#F5F6F7] transition-colors hover:border-white/[0.26] hover:bg-white/[0.08]"
              >
                GitHub Releases Feed
                <ExternalLink className="h-3.5 w-3.5 text-[#A0A4AA]" />
              </a>
            </div>
          )}
        </div>

        {/* Platform Cards */}
        <div className="mx-auto mt-6 grid max-w-5xl gap-5 lg:grid-cols-3">
          {PLATFORM_ORDER.map((id) => {
            const spec = PLATFORMS[id];
            const asset =
              id === "windows"
                ? release?.windows ?? null
                : id === "macos"
                  ? release?.macos ?? null
                  : null;
            const isRecommended = recommended === id;
            const isSelected = selectedPlatform === id;

            return (
              <section
                key={id}
                onClick={() => setSelectedPlatform(id)}
                aria-label={spec.productTitle}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 transition-all duration-300 cursor-pointer ${
                  isSelected
                    ? "border border-sky-300/35 bg-gradient-to-b from-[#1A1F28]/90 to-[#11141A] shadow-[0_0_52px_-20px_rgba(125,211,252,0.28),inset_0_1px_0_rgba(255,255,255,0.16)]"
                    : "surface-card hover:border-white/[0.18]"
                }`}
              >
                {isSelected ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
                  />
                ) : null}

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-[#1A1D22]">
                      <PlatformCardIcon id={id} />
                    </span>
                    {isRecommended ? (
                      <span className="rounded-full border border-white/[0.18] bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#F5F6F7]">
                        Recommended
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-5 text-[19px] font-medium tracking-[-0.02em] text-[#F5F6F7]">
                    {spec.productTitle}
                  </h2>
                  <p className="mt-1.5 text-[12.5px] text-[#737982]">
                    {spec.packageLabel} · {spec.requirements}
                  </p>

                  {asset ? (
                    <dl className="mt-5 space-y-2 rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3.5 font-mono text-[11.5px]">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#737982]">Artifact</dt>
                        <dd className="max-w-[180px] truncate text-[#E5E7EB]">{asset.fileName}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#737982]">Size</dt>
                        <dd className="text-[#F5F6F7]">{asset.sizeFormatted}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#737982]">Architecture</dt>
                        <dd className="text-[#D8DCE3]">{asset.architecture}</dd>
                      </div>
                      {asset.sha256 ? (
                        <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                          <dt className="inline-flex items-center gap-1 text-[#737982]">
                            <ShieldCheck className="h-3 w-3 text-emerald-400" />
                            SHA-256
                          </dt>
                          <dd className="flex items-center gap-1.5">
                            <span className="text-[#D8DCE3]">{asset.sha256.slice(0, 12)}…</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleCopySha(asset.sha256!);
                              }}
                              aria-label="Copy SHA-256 checksum"
                              className="cursor-pointer text-[#A0A4AA] transition-colors hover:text-[#F5F6F7]"
                            >
                              {copiedSha === asset.sha256 ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  ) : id !== "web" ? (
                    <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3.5 text-[12.5px] font-light leading-relaxed text-[#A0A4AA]">
                      Target architecture:{" "}
                      <strong className="font-medium text-[#F5F6F7]">{spec.architectureLabel}</strong>.
                      Binary installer will appear here automatically once published to GitHub
                      Releases.
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0B0D10] p-3.5 text-[12.5px] font-light leading-relaxed text-[#A0A4AA]">
                      Runs immediately in modern desktop and tablet browsers with full SSE streaming
                      and the dockable CodeMirror SQL Workspace.
                    </div>
                  )}
                </div>

                <div className="mt-6 border-t border-white/[0.07] pt-4">
                  {id === "web" ? (
                    <Link
                      to={user ? "/workspaces" : "/login"}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-4 text-[13px] font-medium text-[#08090B] transition-colors hover:bg-white"
                    >
                      <span>{user ? "Open Web Workspace" : "Launch Web Application"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : asset ? (
                    <a
                      href={asset.downloadUrl}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F5F6F7] px-4 text-[13px] font-medium text-[#08090B] transition-colors hover:bg-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download {spec.fileExtension}</span>
                    </a>
                  ) : (
                    <a
                      href={getGithubReleasesPageUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.03] px-4 text-[13px] font-medium text-[#F5F6F7] transition-colors hover:border-white/[0.26] hover:bg-white/[0.08]"
                    >
                      <span>Check GitHub Releases</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#A0A4AA]" />
                    </a>
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {/* Published Release Notes (if available) */}
        {release?.releaseNotes ? (
          <section className="surface-card mx-auto mt-10 max-w-5xl rounded-2xl p-6">
            <h2 className="text-lg font-medium text-[#F5F6F7]">
              Release Notes — {release.releaseName ?? release.version}
            </h2>
            <pre className="mt-4 whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#A0A4AA]">
              {release.releaseNotes}
            </pre>
          </section>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
