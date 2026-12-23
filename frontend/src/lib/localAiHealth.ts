import type { ByokCredentialDto, LocalRuntimeStatus } from "../types/api";

export type LocalModelHealthState =
  | "not_local"
  | "checking"
  | "online"
  | "model_missing"
  | "offline";

export interface LocalModelHealthInfo {
  state: LocalModelHealthState;
  runtimeName: string;
}

function normalizeBaseUrl(raw?: string | null): string {
  if (!raw) return "";
  return raw.trim().replace(/\/+$/, "").toLowerCase().replace("localhost", "127.0.0.1");
}

function inferRuntimeName(baseUrl?: string | null): string {
  const norm = normalizeBaseUrl(baseUrl);
  if (norm.includes(":11434")) return "Ollama";
  if (norm.includes(":1234")) return "LM Studio";
  return "Local AI Server";
}

export function evaluateLocalModelHealth(
  cred: Pick<ByokCredentialDto, "providerType" | "baseUrl" | "modelName"> | null | undefined,
  runtimes: LocalRuntimeStatus[] | null,
  scanning = false,
): LocalModelHealthInfo {
  if (!cred || cred.providerType !== "LOCAL_OPENAI") {
    return { state: "not_local", runtimeName: "" };
  }

  const fallbackName = inferRuntimeName(cred.baseUrl);
  if (runtimes === null) {
    return { state: scanning ? "checking" : "offline", runtimeName: fallbackName };
  }

  const targetUrl = normalizeBaseUrl(cred.baseUrl) || "http://127.0.0.1:11434/v1";
  const matched = runtimes.find((rt) => normalizeBaseUrl(rt.baseUrl) === targetUrl);
  const runtimeName = matched?.name ?? fallbackName;

  if (!matched || !matched.running) {
    return { state: scanning ? "checking" : "offline", runtimeName };
  }

  const wantModel = cred.modelName.trim().toLowerCase();
  const hasModel = matched.models.some((m) => {
    const lower = m.trim().toLowerCase();
    return lower === wantModel || lower === `${wantModel}:latest` || `${lower}:latest` === wantModel;
  });

  return {
    state: hasModel ? "online" : "model_missing",
    runtimeName,
  };
}
