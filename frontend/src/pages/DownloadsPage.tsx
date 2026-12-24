import { Link } from "react-router-dom";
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
import { useState } from "react";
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

function PlatformCardIcon({ id }: { id: PlatformId }) {
  if (id === "windows") return <WindowsIcon className="h-4 w-4 text-[#F5F6F7]" />;
  if (id === "macos") return <AppleIcon className="h-4 w-4 text-[#F5F6F7]" />;
  return <Globe className="h-4 w-4 text-[#F5F6F7]" />;
}

export function DownloadsPage() {
  const { user } = useAuth();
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

  return (
    <div id="top" className="qm-landing relative min-h-screen bg-[#08090B] text-[#F5F6F7] selection:bg-white/20 selection:text-white">
      <Navbar />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden" aria-hidden="true">
        <div
          className="absolute left-1/2 top-[-120px] h-[380px] w-[min(92vw,920px)] -translate-x-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(ellipse 52% 48% at 50% 42%, rgba(235, 242, 255, 0.14) 0%, rgba(190, 208, 240, 0.04) 48%, transparent 76%)",
          }}
        />
        <div className="starfield-layer absolute inset-0 opacity-60" />
      </div>

      <main className="section-container relative z-10 pb-20 pt-28 sm:pb-28 sm:pt-32">
        {/* Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-[#101216]/85 px-4 py-1.5 text-[12px] tracking-[0.02em] text-[#D8DCE3] backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#A0A4AA]" />
            <span>Detected Environment: {detectedOsLabel}</span>
          </div>

          <h1 className="mt-5 text-4xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-5xl">
            Download QueryMind AI
          </h1>
          <p className="mt-4 text-[15px] font-light leading-relaxed text-[#A0A4AA] sm:text-[16px]">
            Install QueryMind Desktop on Windows (
            <code className="rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[13px] text-[#E5E7EB]">
              .exe
            </code>
            ) or macOS (
            <code className="rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[13px] text-[#E5E7EB]">
              .dmg
            </code>
            ) for native local database connectivity and local AI models, or launch the browser
            application instantly.
          </p>
        </div>

        {/* Live Release Telemetry Banner */}
        <div className="surface-card mt-8 rounded-2xl p-5">
          {loading ? (
            <div className="space-y-2.5" role="status" aria-busy="true">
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
              <div className="space-y-1">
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
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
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
                className={`flex flex-col justify-between rounded-2xl p-6 transition-colors duration-300 ${
                  isSelected
                    ? "border border-white/[0.24] bg-gradient-to-b from-[#1A1D22]/85 to-[#14171B] shadow-[0_0_50px_-18px_rgba(220,230,255,0.2),inset_0_1px_0_rgba(255,255,255,0.16)]"
                    : "surface-card hover:border-white/[0.18]"
                }`}
              >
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
          <section className="surface-card mt-12 rounded-2xl p-6">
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
