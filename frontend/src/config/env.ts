/**
 * Centralized frontend environment configuration.
 * Never store secrets or privileged backend credentials in VITE_* variables.
 */
export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || "/api/v1",
} as const;
