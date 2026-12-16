import { env } from "../config/env";
import type { ApiResponse } from "../types/api";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly traceId?: string;
  readonly details?: string[];

  constructor(
    message: string,
    options: { code: string; status: number; traceId?: string; details?: string[] },
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = options.code;
    this.status = options.status;
    this.traceId = options.traceId;
    this.details = options.details;
  }
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<ApiResponse<T>> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${env.apiBaseUrl.replace(/\/$/, "")}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiClientError("Unable to reach the QueryMind API server.", {
      code: "NETWORK_ERROR",
      status: 0,
    });
  }

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError("Received a non-JSON response from the server.", {
      code: "INVALID_RESPONSE",
      status: response.status,
    });
  }

  if (!response.ok || !payload.success) {
    throw new ApiClientError(payload.error?.message || "Request failed.", {
      code: payload.error?.code || "HTTP_ERROR",
      status: response.status,
      traceId: payload.traceId,
      details: payload.error?.details,
    });
  }

  return payload;
}
