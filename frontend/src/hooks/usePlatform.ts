import { useMemo, useState } from "react";
import type { PlatformId } from "../config/platforms";

export interface DetectedClientPlatform {
  recommended: PlatformId;
  detectedOsLabel: string;
  isDesktopOs: boolean;
}

export function detectClientPlatform(userAgent?: string, platformHint?: string): DetectedClientPlatform {
  const ua = (
    userAgent ??
    (typeof navigator !== "undefined" ? navigator.userAgent : "")
  ).toLowerCase();
  const plat = (
    platformHint ??
    (typeof navigator !== "undefined" ? navigator.platform : "")
  ).toLowerCase();

  // Mobile/tablet OSes default to Web App recommendation
  if (/iphone|ipad|ipod|android/.test(ua)) {
    return {
      recommended: "web",
      detectedOsLabel: "Mobile Browser",
      isDesktopOs: false,
    };
  }

  if (plat.includes("win") || ua.includes("windows")) {
    return {
      recommended: "windows",
      detectedOsLabel: "Windows",
      isDesktopOs: true,
    };
  }

  if (plat.includes("mac") || ua.includes("mac os") || ua.includes("macintosh")) {
    return {
      recommended: "macos",
      detectedOsLabel: "macOS",
      isDesktopOs: true,
    };
  }

  return {
    recommended: "web",
    detectedOsLabel: "Web Browser",
    isDesktopOs: false,
  };
}

export function usePlatform() {
  const detected = useMemo(() => detectClientPlatform(), []);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>(detected.recommended);

  return {
    ...detected,
    selectedPlatform,
    setSelectedPlatform,
  };
}
