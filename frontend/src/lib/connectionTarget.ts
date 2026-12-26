import { getDesktopBridge } from "../config/env";
import { ApiClientError } from "../services/apiClient";

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/^\[|\]$/g, "");
}

export function isLoopbackHost(host: string): boolean {
  const h = normalizeHost(host);
  if (!h) return false;
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h === "::1" ||
    h === "0:0:0:0:0:0:0:1" ||
    h === "0.0.0.0" ||
    h === "host.docker.internal" ||
    /^127(?:\.\d{1,3}){3}$/.test(h)
  );
}

export function isPrivateLanHost(host: string): boolean {
  const h = normalizeHost(host);
  if (!h) return false;
  return (
    h.startsWith("10.") ||
    h.startsWith("192.168.") ||
    h.startsWith("169.254.") ||
    h.endsWith(".local") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  );
}

/**
 * Returns true when running on a deployed cloud web origin (not Electron Desktop
 * and not local development on localhost/127.0.0.1/::1).
 */
export function isHostedWebRuntime(hostname?: string): boolean {
  if (getDesktopBridge()) return false;
  const host =
    hostname ??
    (typeof window !== "undefined" ? window.location.hostname : "");
  const normalized = normalizeHost(host);
  if (
    !normalized ||
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  ) {
    return false;
  }
  return true;
}

export function isEgressBlockedError(err: unknown): boolean {
  if (err instanceof ApiClientError && err.code === "SSRF_EGRESS_BLOCKED") {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("loopback") ||
      msg.includes("egress policy") ||
      msg.includes("private network")
    );
  }
  return false;
}
