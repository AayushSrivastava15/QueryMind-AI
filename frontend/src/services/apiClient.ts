import { getApiBaseUrl } from "../config/env";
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

interface RequestOptions {
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

async function apiRequest<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${getApiBaseUrl().replace(/\/$/, "")}${normalizedPath}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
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

export function apiGet<T>(
  path: string,
  signal?: AbortSignal,
  token?: string,
): Promise<ApiResponse<T>> {
  return apiRequest<T>("GET", path, { signal, token });
}

export function apiPost<T>(
  path: string,
  body: unknown,
  token?: string,
): Promise<ApiResponse<T>> {
  return apiRequest<T>("POST", path, { body, token });
}

export function apiPut<T>(
  path: string,
  body: unknown,
  token?: string,
): Promise<ApiResponse<T>> {
  return apiRequest<T>("PUT", path, { body, token });
}

export function apiPatch<T>(
  path: string,
  body: unknown,
  token?: string,
): Promise<ApiResponse<T>> {
  return apiRequest<T>("PATCH", path, { body, token });
}

export function apiDelete<T>(path: string, token?: string): Promise<ApiResponse<T>> {
  return apiRequest<T>("DELETE", path, { token });
}
