import { getApiBaseUrl } from "../config/env";
import { ApiClientError } from "./apiClient";
import type {
  ActivityEvent,
  ApiResponse,
  GeneratedQueryDto,
  GenerateSqlPayload,
  StreamDoneEvent,
  StreamTokenEvent,
} from "../types/api";

export interface QueryStreamHandlers {
  onActivity?: (event: ActivityEvent) => void;
  onToken?: (event: StreamTokenEvent) => void;
  onResult?: (result: GeneratedQueryDto) => void;
  onDone?: (event: StreamDoneEvent) => void;
  onError?: (error: ApiClientError) => void;
}

/**
 * Reusable authenticated POST-based Server-Sent Events (SSE) client built on fetch + ReadableStream.
 * Supports Bearer tokens, real AbortController cancellation, and chunk-safe frame parsing.
 */
export async function streamPostSse<TResult>(
  path: string,
  body: unknown,
  token: string,
  signal: AbortSignal,
  handlers: {
    onActivity?: (event: ActivityEvent) => void;
    onToken?: (event: StreamTokenEvent) => void;
    onResult?: (result: TResult) => void;
    onDone?: (event: StreamDoneEvent) => void;
    onError?: (error: ApiClientError) => void;
  },
): Promise<void> {
  const url = `${getApiBaseUrl()}${path}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    let code = `HTTP_${response.status}`;
    let message = `Streaming request failed with status ${response.status}.`;
    try {
      const payload = (await response.json()) as ApiResponse<unknown>;
      if (payload.error) {
        code = payload.error.code || code;
        message = payload.error.message || message;
      }
    } catch {
      // keep default HTTP error message
    }
    throw new ApiClientError(message, { code, status: response.status });
  }

  if (!response.body) {
    throw new ApiClientError("Streaming response body is unavailable.", {
      code: "STREAM_UNAVAILABLE",
      status: 502,
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const dispatchFrame = (rawFrame: string) => {
    const lines = rawFrame.split(/\r?\n/);
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === "activity") {
      handlers.onActivity?.(parsed as ActivityEvent);
    } else if (eventName === "token") {
      handlers.onToken?.(parsed as StreamTokenEvent);
    } else if (eventName === "result") {
      handlers.onResult?.(parsed as TResult);
    } else if (eventName === "done") {
      handlers.onDone?.(parsed as StreamDoneEvent);
    } else if (eventName === "error") {
      const envelope = parsed as ApiResponse<unknown>;
      const code = envelope?.error?.code ?? "STREAM_GENERATION_FAILED";
      const message = envelope?.error?.message ?? "Streaming generation failed.";
      const apiErr = new ApiClientError(message, { code, status: 502 });
      handlers.onError?.(apiErr);
      throw apiErr;
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sepIndex = buffer.search(/\r?\n\r?\n/);
      while (sepIndex !== -1) {
        const rawFrame = buffer.slice(0, sepIndex);
        const match = buffer.slice(sepIndex).match(/^\r?\n\r?\n/);
        buffer = buffer.slice(sepIndex + (match ? match[0].length : 2));
        dispatchFrame(rawFrame);
        sepIndex = buffer.search(/\r?\n\r?\n/);
      }
    }

    const trailing = buffer.trim();
    if (trailing) {
      dispatchFrame(trailing);
    }
  } finally {
    reader.releaseLock();
  }
}

export function streamGenerateSqlTurn(
  token: string,
  workspaceId: string,
  connectionId: string,
  sessionId: string,
  payload: GenerateSqlPayload,
  signal: AbortSignal,
  handlers: QueryStreamHandlers,
): Promise<void> {
  return streamPostSse<GeneratedQueryDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/sessions/${encodeURIComponent(sessionId)}/queries/stream`,
    payload,
    token,
    signal,
    handlers,
  );
}

export function streamGenerateIncognitoSqlTurn(
  token: string,
  workspaceId: string,
  connectionId: string,
  payload: GenerateSqlPayload,
  signal: AbortSignal,
  handlers: QueryStreamHandlers,
): Promise<void> {
  return streamPostSse<GeneratedQueryDto>(
    `/workspaces/${encodeURIComponent(workspaceId)}/connections/${encodeURIComponent(connectionId)}/incognito/queries/stream`,
    payload,
    token,
    signal,
    handlers,
  );
}
