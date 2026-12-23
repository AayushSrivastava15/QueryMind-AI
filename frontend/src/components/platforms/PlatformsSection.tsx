import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Monitor,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  getGithubReleasesPageUrl,
  PLATFORMS,
  PLATFORM_ORDER,
  type PlatformId,
} from "../../config/platforms";
import { useAuth } from "../../features/auth/AuthContext";
import { usePlatform } from "../../hooks/usePlatform";
import { useReleases } from "../../hooks/useReleases";
import { cn } from "../../lib/utils";

function PlatformIcon({ id }: { id: PlatformId }) {
  if (id === "windows") return <Monitor className="h-5 w-5 text-[#A78BFA]" />;
  if (id === "macos") return <Laptop className="h-5 w-5 text-[#E9A5FF]" />;
  return <Globe className="h-5 w-5 text-[#8B5CF6]" />;
}

export function PlatformsSection() {
  const { user } = useAuth();
  const { recommended, selectedPlatform, setSelectedPlatform } = usePlatform();
  const { release, loading, error, refresh } = useReleases();

  return (
    <section id="platforms" className="border-b border-[#252230] bg-[#0B0A10] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.18em] text-[#A78BFA]">
              Cross-Platform Runtime
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-4xl">
              Native on Windows &amp; macOS. Instant on the Web.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              Run QueryMind AI as a packaged desktop application for local databases and local AI
              models, or launch the browser workspace immediately with zero installation.
            </p>
          </div>

          {/* Manual Platform Selector */}
          <div
            role="tablist"
            aria-label="Select target platform"
            className="inline-flex self-start rounded-xl border border-[#252230] bg-[#050507] p-1 lg:self-auto"
          >
            {PLATFORM_ORDER.map((id) => {
              const spec = PLATFORMS[id];
              const isSelected = selectedPlatform === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setSelectedPlatform(id)}
                  className={cn(
                    "rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[#8B5CF6] text-white shadow-[0_0_20px_rgba(139,92,246,0.35)]"
                      : "text-[#A1A1AA] hover:text-[#F5F3FF]",
                  )}
                >
                  {spec.name}
                  {recommended === id ? " · Recommended" : ""}
                </button>
              );
            })}
          </div>
        </div>

        {/* Equal-Importance Three-Column Platform Cards */}
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLATFORM_ORDER.map((id) => {
            const spec = PLATFORMS[id];
            const isRecommended = recommended === id;
            const isSelected = selectedPlatform === id;
            const asset =
              id === "windows"
                ? release?.windows ?? null
                : id === "macos"
                  ? release?.macos ?? null
                  : null;

            return (
              <div
                key={id}
                onClick={() => setSelectedPlatform(id)}
                className={cn(
                  "group relative flex flex-col justify-between rounded-2xl border bg-[#111019] p-6 transition-all duration-200",
                  isSelected
                    ? "border-[#8B5CF6]/75 shadow-[0_0_40px_rgba(139,92,246,0.16)]"
                    : "border-[#252230] hover:border-[#8B5CF6]/45",
                )}
              >
                {/* Top Purple Glow Accent */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#A78BFA]/60 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                />

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#252230] bg-[#0B0A10]">
                      <PlatformIcon id={id} />
                    </span>

                    {isRecommended ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-2.5 py-1 font-[var(--font-mono)] text-[11px] font-medium text-[#E9A5FF]">
                        <Sparkles className="h-3 w-3" />
                        Recommended for you
                      </span>
                    ) : (
                      <span className="rounded-full border border-[#252230] bg-[#0B0A10] px-2.5 py-1 font-[var(--font-mono)] text-[11px] text-[#A1A1AA]">
                        {spec.fileExtension ?? "Browser"}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-5 font-[var(--font-display)] text-xl font-semibold text-[#F5F3FF]">
                    {spec.productTitle}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#A78BFA]">
                    {spec.packageLabel} · {spec.architectureLabel}
                  </p>

                  {/* Real Release Metadata Box */}
                  <div className="mt-4 rounded-xl border border-[#252230] bg-[#0B0A10] px-3.5 py-2.5 text-xs">
                    {id === "web" ? (
                      <div className="flex items-center justify-between text-[#A1A1AA]">
                        <span>Deployment</span>
                        <span className="font-[var(--font-mono)] text-[#E9A5FF]">
                          Live Cloud / Self-Hosted
                        </span>
                      </div>
                    ) : loading ? (
                      <div className="flex items-center justify-between text-[#A1A1AA]">
                        <span>Checking GitHub Releases…</span>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#A78BFA]" />
                      </div>
                    ) : error ? (
                      <div className="flex items-center justify-between gap-2 text-[#A1A1AA]">
                        <span className="truncate">Release check unavailable</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            refresh();
                          }}
                          className="shrink-0 font-medium text-[#A78BFA] hover:underline cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    ) : asset && release?.version ? (
                      <div className="flex items-center justify-between text-[#A1A1AA]">
                        <span className="font-[var(--font-mono)] text-[#F5F3FF]">
                          {release.version}
                        </span>
                        <span className="font-[var(--font-mono)] text-[#A78BFA]">
                          {asset.sizeFormatted} · {asset.architecture}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-[#A1A1AA]">
                        <span>Status</span>
                        <span className="font-[var(--font-mono)] text-[#A1A1AA]">
                          Installer not yet published
                        </span>
                      </div>
                    )}
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs text-[#A1A1AA]">
                    {spec.highlights.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Button — Never simulates fake downloads */}
                <div className="mt-6 border-t border-[#252230] pt-5">
                  {id === "web" ? (
                    <Link
                      to={user ? "/workspaces" : "/login"}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.32)] transition-colors hover:bg-[#7C3AED]"
                    >
                      <span>{user ? "Open Web Workspace" : "Open Web Application"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : asset ? (
                    <a
                      href={asset.downloadUrl}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.32)] transition-colors hover:bg-[#7C3AED]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        Download for {spec.name} ({asset.sizeFormatted})
                      </span>
                    </a>
                  ) : (
                    <div className="flex gap-2">
                      <Link
                        to="/downloads"
                        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#252230] bg-[#0B0A10] px-3 text-xs font-semibold text-[#F5F3FF] transition-colors hover:border-[#8B5CF6]/55"
                      >
                        <span>Release Details</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#A78BFA]" />
                      </Link>
                      <a
                        href={getGithubReleasesPageUrl()}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`View ${spec.name} releases on GitHub`}
                        className="inline-flex h-11 items-center justify-center rounded-xl border border-[#252230] bg-[#0B0A10] px-3 text-xs text-[#A1A1AA] transition-colors hover:border-[#8B5CF6]/55 hover:text-[#F5F3FF]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
