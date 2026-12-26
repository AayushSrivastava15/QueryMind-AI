import { describe, expect, it, afterEach } from "vitest";
import { ApiClientError } from "../services/apiClient";
import {
  isEgressBlockedError,
  isHostedWebRuntime,
  isLoopbackHost,
  isPrivateLanHost,
} from "./connectionTarget";

describe("connectionTarget", () => {
  afterEach(() => {
    delete window.querymindDesktop;
  });

  it("detects loopback hosts accurately", () => {
    expect(isLoopbackHost("localhost")).toBe(true);
    expect(isLoopbackHost(" LOCALHOST ")).toBe(true);
    expect(isLoopbackHost("db.localhost")).toBe(true);
    expect(isLoopbackHost("127.0.0.1")).toBe(true);
    expect(isLoopbackHost("127.10.20.30")).toBe(true);
    expect(isLoopbackHost("[::1]")).toBe(true);
    expect(isLoopbackHost("0.0.0.0")).toBe(true);
    expect(isLoopbackHost("host.docker.internal")).toBe(true);

    expect(isLoopbackHost("db.neon.tech")).toBe(false);
    expect(isLoopbackHost("192.168.1.5")).toBe(false);
    expect(isLoopbackHost("")).toBe(false);
  });

  it("detects private LAN hosts accurately", () => {
    expect(isPrivateLanHost("10.0.0.5")).toBe(true);
    expect(isPrivateLanHost("192.168.1.25")).toBe(true);
    expect(isPrivateLanHost("172.16.0.10")).toBe(true);
    expect(isPrivateLanHost("172.31.255.1")).toBe(true);
    expect(isPrivateLanHost("169.254.169.254")).toBe(true);
    expect(isPrivateLanHost("postgres.local")).toBe(true);

    expect(isPrivateLanHost("172.15.0.1")).toBe(false);
    expect(isPrivateLanHost("172.32.0.1")).toBe(false);
    expect(isPrivateLanHost("db.supabase.co")).toBe(false);
  });

  it("distinguishes hosted web origins from local dev and desktop app", () => {
    expect(isHostedWebRuntime("localhost")).toBe(false);
    expect(isHostedWebRuntime("127.0.0.1")).toBe(false);
    expect(isHostedWebRuntime("::1")).toBe(false);
    expect(isHostedWebRuntime("")).toBe(false);
    expect(isHostedWebRuntime("main.d2m5deqymbhfzo.amplifyapp.com")).toBe(true);
    expect(isHostedWebRuntime("app.querymind.ai")).toBe(true);

    window.querymindDesktop = {
      isDesktop: true,
      apiBaseUrl: "http://127.0.0.1:59998/api/v1",
      sessionToken: "tok",
      platform: "win32",
    };
    expect(isHostedWebRuntime("main.d2m5deqymbhfzo.amplifyapp.com")).toBe(false);
  });

  it("detects SSRF_EGRESS_BLOCKED and loopback policy errors", () => {
    expect(
      isEgressBlockedError(
        new ApiClientError("Blocked", {
          code: "SSRF_EGRESS_BLOCKED",
          status: 403,
        }),
      ),
    ).toBe(true);
    expect(
      isEgressBlockedError(
        new Error("Loopback database targets are disabled in Web MVP egress policy"),
      ),
    ).toBe(true);
    expect(
      isEgressBlockedError(
        new ApiClientError("Other error", {
          code: "FORBIDDEN",
          status: 403,
        }),
      ),
    ).toBe(false);
    expect(isEgressBlockedError(new Error("Network error"))).toBe(false);
    expect(isEgressBlockedError("string error")).toBe(false);
  });
});
