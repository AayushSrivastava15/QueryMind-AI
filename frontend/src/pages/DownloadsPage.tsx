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
  Laptop,
  Monitor,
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
import { Footer } from "../components/landing/Footer";
import { Navbar } from "../components/landing/Navbar";
import { Skeleton } from "../components/ui/skeleton";
import "../styles/landing.css";

function PlatformCardIcon({ id }: { id: PlatformId }) {
  if (id === "windows") return <Monitor className="h-5 w-5 text-[#A78BFA]" />;
  if (id === "macos") return <Laptop className="h-5 w-5 text-[#E9A5FF]" />;
  return <Globe className="h-5 w-5 text-[#8B5CF6]" />;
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
    <div id="top" className="qm-landing min-h-screen bg-[#08090B] text-[#F5F6F7]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 sm:pb-20 sm:pt-28 lg:px-8">
        {/* Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#252230] bg-[#111019] px-3.5 py-1 text-xs text-[#A78BFA]">
            <Sparkles className="h-3.5 w-3.5 text-[#E9A5FF]" />
            <span>Detected Environment: {detectedOsLabel}</span>
          </div>

          <h1 className="mt-5 font-[var(--font-display)] text-4xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl">
            Download QueryMind AI
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#A1A1AA]">
            Install QueryMind Desktop on Windows (`.exe`) or macOS (`.dmg`) for native local
            database connectivity and local AI models, or launch the browser application instantly.
          </p>
        </div>

        {/* Live Release Telemetry Banner */}
        <div className="mt-8 rounded-2xl border border-[#252230] bg-[#111019] p-5">
          {loading ? (
            <div className="space-y-2.5" role="status" aria-busy="true">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
          ) : error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-2 text-amber-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Could not reach GitHub Releases API ({error})</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={refresh}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#252230] bg-[#050507] px-3 py-1.5 font-medium text-[#F5F3FF] hover:border-[#8B5CF6]/55 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#A78BFA]" />
                  Retry
                </button>
                <a
                  href={getGithubReleasesPageUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3 py-1.5 font-semibold text-white"
                >
                  Open GitHub Releases
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : release?.availability === "available" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 font-[var(--font-mono)] font-semibold text-emerald-300">
                  Latest Release: {release.version}
                </span>
                {release.publishedAt ? (
                  <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
                    <Calendar className="h-3.5 w-3.5 text-[#A78BFA]" />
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
                className="inline-flex items-center gap-1.5 font-medium text-[#A78BFA] hover:text-[#E9A5FF]"
              >
                View on GitHub Releases
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#F5F3FF]">
                  Desktop installers have not been tagged on GitHub Releases yet.
                </p>
                <p className="text-[#A1A1AA]">
                  QueryMind never shows fake download links or simulated binaries. Use QueryMind Web
                  immediately below, or inspect the repository release feed directly.
                </p>
              </div>
              <a
                href={getGithubReleasesPageUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#252230] bg-[#050507] px-3.5 py-2 font-medium text-[#F5F3FF] hover:border-[#8B5CF6]/55"
              >
                GitHub Releases Feed
                <ExternalLink className="h-3.5 w-3.5 text-[#A78BFA]" />
              </a>
            </div>
          )}
        </div>

        {/* Platform Cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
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
                className={`flex flex-col justify-between rounded-2xl border bg-[#111019] p-6 transition-colors ${
                  isSelected ? "border-[#8B5CF6]/75" : "border-[#252230] hover:border-[#8B5CF6]/45"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#252230] bg-[#0B0A10]">
                      <PlatformCardIcon id={id} />
                    </span>
                    {isRecommended ? (
                      <span className="rounded-full border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[#E9A5FF]">
                        Recommended
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-5 font-[var(--font-display)] text-xl font-semibold text-[#F5F3FF]">
                    {spec.productTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[#A78BFA]">
                    {spec.packageLabel} · {spec.requirements}
                  </p>

                  {asset ? (
                    <dl className="mt-4 space-y-1.5 rounded-xl border border-[#252230] bg-[#050507] p-3.5 font-[var(--font-mono)] text-[11px]">
                      <div className="flex justify-between">
                        <dt className="text-[#A1A1AA]">Artifact</dt>
                        <dd className="truncate max-w-[180px] text-[#F5F3FF]">{asset.fileName}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#A1A1AA]">Size</dt>
                        <dd className="text-[#E9A5FF]">{asset.sizeFormatted}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#A1A1AA]">Architecture</dt>
                        <dd className="text-[#F5F3FF]">{asset.architecture}</dd>
                      </div>
                      {asset.sha256 ? (
                        <div className="flex items-center justify-between gap-2 border-t border-[#252230] pt-1.5">
                          <dt className="inline-flex items-center gap-1 text-[#A1A1AA]">
                            <ShieldCheck className="h-3 w-3 text-emerald-400" />
                            SHA-256
                          </dt>
                          <dd className="flex items-center gap-1.5">
                            <span className="text-[#F5F3FF]">{asset.sha256.slice(0, 12)}…</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleCopySha(asset.sha256!);
                              }}
                              aria-label="Copy SHA-256 checksum"
                              className="text-[#A78BFA] hover:text-[#F5F3FF] cursor-pointer"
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
                    <div className="mt-4 rounded-xl border border-[#252230] bg-[#050507] p-3.5 text-xs text-[#A1A1AA]">
                      Target architecture: <strong className="text-[#F5F3FF]">{spec.architectureLabel}</strong>.
                      Binary installer will appear here automatically once published to GitHub Releases.
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-[#252230] bg-[#050507] p-3.5 text-xs text-[#A1A1AA]">
                      Runs immediately in modern desktop and tablet browsers with full SSE streaming
                      and the dockable CodeMirror SQL Workspace.
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-[#252230]">
                  {id === "web" ? (
                    <Link
                      to={user ? "/workspaces" : "/login"}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                    >
                      <span>{user ? "Open Web Workspace" : "Launch Web Application"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : asset ? (
                    <a
                      href={asset.downloadUrl}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download {spec.fileExtension}</span>
                    </a>
                  ) : (
                    <a
                      href={getGithubReleasesPageUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#252230] bg-[#050507] px-4 text-xs font-semibold text-[#F5F3FF] hover:border-[#8B5CF6]/55"
                    >
                      <span>Check GitHub Releases</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#A78BFA]" />
                    </a>
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {/* Published Release Notes (if available) */}
        {release?.releaseNotes ? (
          <section className="mt-12 rounded-2xl border border-[#252230] bg-[#111019] p-6">
            <h2 className="font-[var(--font-display)] text-lg font-semibold text-[#F5F3FF]">
              Release Notes — {release.releaseName ?? release.version}
            </h2>
            <pre className="mt-4 whitespace-pre-wrap font-[var(--font-mono)] text-xs leading-relaxed text-[#A1A1AA]">
              {release.releaseNotes}
            </pre>
          </section>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
