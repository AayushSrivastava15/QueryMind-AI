export interface ExternalAuthResultPayload {
  readonly status: "success" | "cancelled" | "error";
  readonly googleIdToken?: string | null;
  readonly googleAccessToken?: string | null;
  readonly email?: string | null;
  readonly displayName?: string | null;
  readonly message?: string | null;
}

export interface QueryMindDesktopBridge {
  readonly isDesktop: boolean;
  readonly apiBaseUrl: string;
  readonly cloudApiBaseUrl?: string;
  readonly sessionToken: string;
  readonly platform: string;
  readonly setTitleBarTheme?: (theme: "light" | "dark") => void;
  readonly startExternalAuth?: (mode?: "signin" | "signup") => Promise<{ authUrl: string }>;
  readonly cancelExternalAuth?: () => Promise<{ ok: boolean }>;
  readonly onExternalAuthResult?: (
    callback: (payload: ExternalAuthResultPayload) => void,
  ) => () => void;
}

declare global {
  interface Window {
    querymindDesktop?: QueryMindDesktopBridge;
  }
}

export {};
