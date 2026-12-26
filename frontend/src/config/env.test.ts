import { afterEach, describe, expect, it } from "vitest";
import { DESKTOP_LOCAL_MODE_KEY, getApiBaseUrl } from "./env";

describe("getApiBaseUrl dual-mode routing", () => {
  afterEach(() => {
    delete window.querymindDesktop;
    window.localStorage.removeItem(DESKTOP_LOCAL_MODE_KEY);
  });

  it("uses relative /api/v1 on standard web browsers", () => {
    expect(getApiBaseUrl()).toBe("/api/v1");
  });

  it("uses the embedded H2 sidecar when Desktop is in offline Local Mode", () => {
    window.querymindDesktop = {
      isDesktop: true,
      apiBaseUrl: "http://127.0.0.1:54321/api/v1",
      cloudApiBaseUrl: "https://api.querymind.example/api/v1",
      sessionToken: "local-token",
      platform: "win32",
    };
    window.localStorage.setItem(DESKTOP_LOCAL_MODE_KEY, "true");

    expect(getApiBaseUrl()).toBe("http://127.0.0.1:54321/api/v1");
  });

  it("uses the shared cloud backend API when Desktop is signed into a cloud account", () => {
    window.querymindDesktop = {
      isDesktop: true,
      apiBaseUrl: "http://127.0.0.1:54321/api/v1",
      cloudApiBaseUrl: "https://api.querymind.example/api/v1",
      sessionToken: "local-token",
      platform: "win32",
    };

    expect(getApiBaseUrl()).toBe("https://api.querymind.example/api/v1");
  });

  it("falls back to the embedded sidecar when Desktop is signed in but no cloudApiBaseUrl is configured", () => {
    window.querymindDesktop = {
      isDesktop: true,
      apiBaseUrl: "http://127.0.0.1:54321/api/v1",
      cloudApiBaseUrl: "",
      sessionToken: "local-token",
      platform: "win32",
    };

    expect(getApiBaseUrl()).toBe("http://127.0.0.1:54321/api/v1");
  });
});
