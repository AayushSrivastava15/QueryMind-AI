/**
 * Centralized frontend environment configuration.
 * Never store secrets or privileged backend credentials in VITE_* variables.
 */
export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || "/api/v1",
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

export function getApiBaseUrl(): string {
  const bridge = getDesktopBridge();
  return bridge?.apiBaseUrl || env.apiBaseUrl;
}
