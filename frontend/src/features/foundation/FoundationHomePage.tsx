import { useEffect, useState } from "react";
import { StatusBanner } from "../../components/common/StatusBanner";
import { Skeleton } from "../../components/ui/skeleton";
import { ApiClientError, apiGet } from "../../services/apiClient";
import type { HealthStatus } from "../../types/api";

type LoadState =
  | { status: "loading" }
  | { status: "success"; health: HealthStatus; traceId: string }
  | { status: "error"; message: string; code: string };

export function FoundationHomePage() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    apiGet<HealthStatus>("/health", controller.signal)
      .then((res) => {
        if (!res.data) {
          setState({ status: "error", code: "EMPTY_DATA", message: "Health payload was empty." });
          return;
        }
        setState({ status: "success", health: res.data, traceId: res.traceId });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiClientError) {
          setState({ status: "error", code: err.code, message: err.message });
          return;
        }
        setState({ status: "error", code: "UNKNOWN_ERROR", message: "Unexpected client error." });
      });

    return () => controller.abort();
  }, []);

  return (
    <section className="foundation-card">
      <h1>Application Foundation</h1>
      <p className="foundation-subtitle">
        Cross-platform natural-language interface for Oracle and PostgreSQL databases.
      </p>

      {state.status === "loading" && (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">Checking backend connectivity...</span>
          <div className="rounded-lg border border-white/10 bg-[#080B12] p-4 space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-3.5 w-40" />
        </div>
      )}

      {state.status === "error" && (
        <StatusBanner
          variant="error"
          title={`Backend unavailable (${state.code})`}
          message={state.message}
        />
      )}

      {state.status === "success" && (
        <>
          <StatusBanner
            variant="success"
            title={`Backend status: ${state.health.status}`}
            message={`Service: ${state.health.service} (${state.health.environment}, v${state.health.version})`}
          />
          <p className="foundation-meta">Trace ID: {state.traceId}</p>
        </>
      )}
    </section>
  );
}
