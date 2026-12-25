export interface ExternalAuthResultPayload {
  readonly status: "success" | "cancelled" | "error";
  readonly googleIdToken?: string | null;
  readonly googleAccessToken?: string | null;
  readonly email?: string | null;
  readonly displayName?: string | null;
  readonly message?: string | null;
}

export interface DesktopUpdateState {
  readonly state:
    | "idle"
    | "checking"
    | "available"
    | "downloading"
    | "downloaded"
    | "up-to-date"
    | "error";
  readonly currentVersion: string;
  readonly version: string | null;
  readonly percent: number;
  readonly mode: "native" | "external";
  readonly downloadUrl: string | null;
  readonly message: string | null;
  readonly silent: boolean;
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
  readonly getUpdateState?: () => Promise<DesktopUpdateState>;
  readonly checkForUpdates?: () => Promise<DesktopUpdateState>;
  readonly downloadUpdate?: () => Promise<{ ok: boolean }>;
  readonly quitAndInstall?: () => Promise<{ ok: boolean }>;
  readonly onUpdateStatus?: (
    callback: (payload: DesktopUpdateState) => void,
  ) => () => void;
}

declare global {
  interface Window {
    querymindDesktop?: QueryMindDesktopBridge;
  }
}

export {};
