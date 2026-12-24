import {
  getGithubReleasesPageUrl,
  getReleasesApiUrl,
  type PlatformId,
} from "../config/platforms";

export interface PlatformReleaseAsset {
  platform: Exclude<PlatformId, "web">;
  fileName: string;
  downloadUrl: string;
  sizeBytes: number;
  sizeFormatted: string;
  architecture: string;
  sha256: string | null;
}

export interface ReleaseSnapshot {
  availability: "available" | "not_published";
  version: string | null;
  releaseName: string | null;
  publishedAt: string | null;
  releaseNotes: string | null;
  htmlUrl: string;
  windows: PlatformReleaseAsset | null;
  macos: PlatformReleaseAsset | null;
}

interface GithubAssetPayload {
  name?: string;
  browser_download_url?: string;
  size?: number;
  digest?: string | null;
}

interface GithubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  draft?: boolean;
  assets?: GithubAssetPayload[];
}

let cachedReleasePromise: Promise<ReleaseSnapshot> | null = null;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Unknown size";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
}

function inferArchitecture(fileName: string, fallback: string): string {
  const lower = fileName.toLowerCase();
  if (lower.includes("universal")) return "Universal (Apple Silicon & Intel)";
  if (lower.includes("arm64") || lower.includes("aarch64")) return "arm64 (Apple Silicon)";
  if (lower.includes("x64") || lower.includes("amd64") || lower.includes("x86_64")) return "x64 (64-bit)";
  return fallback;
}

function extractSha256(digest?: string | null): string | null {
  if (!digest) return null;
  const trimmed = digest.trim();
  if (trimmed.toLowerCase().startsWith("sha256:")) {
    return trimmed.slice(7);
  }
  return /^[a-f0-9]{64}$/i.test(trimmed) ? trimmed : null;
}

function matchAsset(
  assets: GithubAssetPayload[],
  platform: "windows" | "macos",
): PlatformReleaseAsset | null {
  const ext = platform === "windows" ? ".exe" : ".dmg";
  const found = assets.find(
    (a) =>
      typeof a.name === "string" &&
      a.name.toLowerCase().endsWith(ext) &&
      typeof a.browser_download_url === "string" &&
      a.browser_download_url.startsWith("https://"),
  );
  if (!found || !found.name || !found.browser_download_url) {
    return null;
  }
  const sizeBytes = typeof found.size === "number" && found.size > 0 ? found.size : 0;
  return {
    platform,
    fileName: found.name,
    downloadUrl: found.browser_download_url,
    sizeBytes,
    sizeFormatted: formatBytes(sizeBytes),
    architecture: inferArchitecture(
      found.name,
      platform === "windows" ? "x64 (64-bit)" : "Apple Silicon & Intel",
    ),
    sha256: extractSha256(found.digest),
  };
}

function buildNotPublishedSnapshot(): ReleaseSnapshot {
  return {
    availability: "not_published",
    version: null,
    releaseName: null,
    publishedAt: null,
    releaseNotes: null,
    htmlUrl: getGithubReleasesPageUrl(),
    windows: null,
    macos: null,
  };
}

export async function fetchLatestRelease(
  options: { forceRefresh?: boolean; signal?: AbortSignal } = {},
): Promise<ReleaseSnapshot> {
  if (!options.forceRefresh && cachedReleasePromise && !options.signal) {
    return cachedReleasePromise;
  }

  const request = (async (): Promise<ReleaseSnapshot> => {
    const response = await fetch(getReleasesApiUrl(), {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
      },
      signal: options.signal,
    });

    if (response.status === 404) {
      return buildNotPublishedSnapshot();
    }

    if (!response.ok) {
      throw new Error(`Release service responded with HTTP ${response.status}.`);
    }

    const data = (await response.json()) as GithubReleasePayload;
    if (data.draft) {
      return buildNotPublishedSnapshot();
    }

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const windows = matchAsset(assets, "windows");
    const macos = matchAsset(assets, "macos");
    const version = typeof data.tag_name === "string" && data.tag_name.trim() ? data.tag_name.trim() : null;

    if (!version && !windows && !macos) {
      return buildNotPublishedSnapshot();
    }

    return {
      availability: "available",
      version,
      releaseName: typeof data.name === "string" && data.name.trim() ? data.name.trim() : version,
      publishedAt: typeof data.published_at === "string" ? data.published_at : null,
      releaseNotes: typeof data.body === "string" && data.body.trim() ? data.body.trim() : null,
      htmlUrl:
        typeof data.html_url === "string" && data.html_url.startsWith("https://")
          ? data.html_url
          : getGithubReleasesPageUrl(),
      windows,
      macos,
    };
  })();

  if (!options.signal) {
    cachedReleasePromise = request.catch((err) => {
      cachedReleasePromise = null;
      throw err;
    });
    return cachedReleasePromise;
  }

  return request;
}

export function resetReleaseCacheForTests(): void {
  cachedReleasePromise = null;
}
