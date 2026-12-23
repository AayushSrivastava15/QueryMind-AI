import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { detectClientPlatform } from "../hooks/usePlatform";
import {
  fetchLatestRelease,
  formatBytes,
  resetReleaseCacheForTests,
} from "./releaseService";

describe("releaseService & platform detection", () => {
  beforeEach(() => {
    resetReleaseCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("detects Windows, macOS, and mobile browsers accurately", () => {
    expect(detectClientPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32").recommended).toBe(
      "windows",
    );
    expect(
      detectClientPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4)", "MacIntel").recommended,
    ).toBe("macos");
    expect(detectClientPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)", "iPhone").recommended).toBe(
      "web",
    );
  });

  it("formats installer sizes honestly", () => {
    expect(formatBytes(88_080_384)).toBe("84.0 MB");
    expect(formatBytes(0)).toBe("Unknown size");
  });

  it("returns not_published when GitHub has no published releases yet (404)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 404 }));
    const snap = await fetchLatestRelease({ forceRefresh: true });
    expect(snap.availability).toBe("not_published");
    expect(snap.windows).toBeNull();
    expect(snap.macos).toBeNull();
  });

  it("extracts Windows .exe, macOS .dmg, and SHA-256 digest from published release payload", async () => {
    const sha = "a".repeat(64);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          tag_name: "v0.2.0",
          name: "QueryMind AI 0.2.0",
          published_at: "2026-12-23T10:00:00Z",
          body: "Added dockable SQL Workspace.",
          html_url: "https://github.com/AayushSrivastava15/QueryMind-AI/releases/tag/v0.2.0",
          assets: [
            {
              name: "QueryMind-AI-Setup-0.2.0-x64.exe",
              browser_download_url: "https://github.com/example/QueryMind-AI-Setup-0.2.0-x64.exe",
              size: 73_400_320,
              digest: `sha256:${sha}`,
            },
            {
              name: "QueryMind-AI-0.2.0-universal.dmg",
              browser_download_url: "https://github.com/example/QueryMind-AI-0.2.0-universal.dmg",
              size: 81_788_928,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const snap = await fetchLatestRelease({ forceRefresh: true });
    expect(snap.availability).toBe("available");
    expect(snap.version).toBe("v0.2.0");
    expect(snap.windows?.sizeFormatted).toBe("70.0 MB");
    expect(snap.windows?.sha256).toBe(sha);
    expect(snap.macos?.architecture).toBe("Universal (Apple Silicon & Intel)");
  });
});
