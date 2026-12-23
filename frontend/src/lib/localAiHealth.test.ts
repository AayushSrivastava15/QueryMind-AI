import { describe, expect, it } from "vitest";
import { evaluateLocalModelHealth } from "./localAiHealth";

describe("evaluateLocalModelHealth", () => {
  const ollamaCred = {
    providerType: "LOCAL_OPENAI" as const,
    baseUrl: "http://127.0.0.1:11434/v1",
    modelName: "qwen2.5-coder:7b",
  };

  it("reports offline when local Ollama server is not running", () => {
    const res = evaluateLocalModelHealth(
      ollamaCred,
      [
        {
          id: "ollama",
          name: "Ollama",
          baseUrl: "http://127.0.0.1:11434/v1",
          running: false,
          models: [],
        },
      ],
      false,
    );
    expect(res.state).toBe("offline");
    expect(res.runtimeName).toBe("Ollama");
  });

  it("reports online when local server is running and model is present", () => {
    const res = evaluateLocalModelHealth(
      ollamaCred,
      [
        {
          id: "ollama",
          name: "Ollama",
          baseUrl: "http://127.0.0.1:11434/v1",
          running: true,
          models: ["qwen2.5-coder:7b", "llama3.1:8b"],
        },
      ],
      false,
    );
    expect(res.state).toBe("online");
  });

  it("reports model_missing when server is running without the configured model", () => {
    const res = evaluateLocalModelHealth(
      ollamaCred,
      [
        {
          id: "ollama",
          name: "Ollama",
          baseUrl: "http://127.0.0.1:11434/v1",
          running: true,
          models: ["llama3.1:8b"],
        },
      ],
      false,
    );
    expect(res.state).toBe("model_missing");
  });

  it("returns not_local for cloud BYOK providers", () => {
    const res = evaluateLocalModelHealth(
      { providerType: "GEMINI", baseUrl: null, modelName: "gemini-2.5-flash" },
      [],
      false,
    );
    expect(res.state).toBe("not_local");
  });
});
