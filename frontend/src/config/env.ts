/**
 * Centralized frontend environment configuration.
 * Never store secrets or privileged backend credentials in VITE_* variables.
 */
export const DESKTOP_LOCAL_MODE_KEY = "qm-desktop-local-mode";

const DEFAULT_DESKTOP_CLOUD_API_URL = "http://localhost:8080/api/v1";

export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || "/api/v1",
  cloudApiBaseUrl: (import.meta.env.VITE_CLOUD_API_BASE_URL as string | undefined)?.trim() || "",
  firebase: {
    apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || "",
    authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || "",
    projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || "",
    appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || "",
  },
} as const;

export const isFirebaseConfigured = Boolean(
  env.firebase.apiKey && env.firebase.authDomain && env.firebase.projectId && env.firebase.appId,
);

export function getDesktopBridge() {
  if (typeof window === "undefined") return undefined;
  return window.querymindDesktop?.isDesktop ? window.querymindDesktop : undefined;
}

export function isDesktopLocalModeActive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DESKTOP_LOCAL_MODE_KEY) === "true";
  } catch {
    return false;
  }
}

export function getDesktopCloudApiBaseUrl(): string {
  const bridge = getDesktopBridge();
  return (
    bridge?.cloudApiBaseUrl?.trim() ||
    env.cloudApiBaseUrl ||
    DEFAULT_DESKTOP_CLOUD_API_URL
  );
}

/**
 * Resolves the active API base URL:
 * - Web browser: uses relative `/api/v1` (or `VITE_API_BASE_URL`)
 * - Desktop offline Local Mode: uses the embedded loopback H2 sidecar (`bridge.apiBaseUrl`)
 * - Desktop signed-in cloud account: uses the shared backend API (Oracle DB) so Web & Desktop stay in sync
 */
export function getApiBaseUrl(): string {
  const bridge = getDesktopBridge();
  if (!bridge) {
    return env.apiBaseUrl;
  }
  if (isDesktopLocalModeActive()) {
    return bridge.apiBaseUrl;
  }
  return getDesktopCloudApiBaseUrl();
}
