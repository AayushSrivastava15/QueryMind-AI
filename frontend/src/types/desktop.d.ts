export interface QueryMindDesktopBridge {
  readonly isDesktop: boolean;
  readonly apiBaseUrl: string;
  readonly sessionToken: string;
  readonly platform: string;
  readonly setTitleBarTheme?: (theme: "light" | "dark") => void;
}

declare global {
  interface Window {
    querymindDesktop?: QueryMindDesktopBridge;
  }
}

export {};
