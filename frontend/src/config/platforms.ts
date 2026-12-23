export type PlatformId = "windows" | "macos" | "web";

export interface PlatformSpec {
  id: PlatformId;
  name: string;
  productTitle: string;
  packageLabel: string;
  fileExtension: string | null;
  architectureLabel: string;
  requirements: string;
  highlights: readonly string[];
  webRoute?: string;
}

const DEFAULT_GITHUB_REPO = "AayushSrivastava15/QueryMind-AI";

export function getGithubRepoSlug(): string {
  const configured = import.meta.env.VITE_GITHUB_REPO as string | undefined;
  return configured && configured.trim().length > 0 ? configured.trim() : DEFAULT_GITHUB_REPO;
}

export function getGithubRepoUrl(): string {
  return `https://github.com/${getGithubRepoSlug()}`;
}

export function getGithubReleasesPageUrl(): string {
  return `${getGithubRepoUrl()}/releases`;
}

export function getReleasesApiUrl(): string {
  const configured = import.meta.env.VITE_RELEASES_API_URL as string | undefined;
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }
  return `https://api.github.com/repos/${getGithubRepoSlug()}/releases/latest`;
}

export const PLATFORMS: Record<PlatformId, PlatformSpec> = {
  windows: {
    id: "windows",
    name: "Windows",
    productTitle: "QueryMind Desktop for Windows",
    packageLabel: "Windows Installer (.exe)",
    fileExtension: ".exe",
    architectureLabel: "x64 (64-bit)",
    requirements: "Windows 10 / 11 (64-bit)",
    highlights: [
      "Native NSIS installer with custom dark/light titlebar",
      "Direct localhost & private-network Oracle / PostgreSQL access",
      "Local AI auto-discovery for Ollama & LM Studio on loopback",
    ],
  },
  macos: {
    id: "macos",
    name: "macOS",
    productTitle: "QueryMind Desktop for macOS",
    packageLabel: "macOS Disk Image (.dmg)",
    fileExtension: ".dmg",
    architectureLabel: "Apple Silicon & Intel",
    requirements: "macOS 13 Ventura or later",
    highlights: [
      "Native macOS .dmg bundle for developer workflows",
      "Local & remote Oracle / PostgreSQL connectivity",
      "Local AI runtime support alongside Cloud & encrypted BYOK",
    ],
  },
  web: {
    id: "web",
    name: "Web",
    productTitle: "QueryMind Web Application",
    packageLabel: "Instant Browser Access",
    fileExtension: null,
    architectureLabel: "Modern Chromium, Safari & Firefox",
    requirements: "No installation required",
    highlights: [
      "Zero-install browser workspace with dockable SQL IDE",
      "Real-time SSE AI streaming & live activity timeline",
      "Deterministic AST governance & human approval gate",
    ],
    webRoute: "/workspaces",
  },
};

export const PLATFORM_ORDER: readonly PlatformId[] = ["windows", "macos", "web"] as const;
