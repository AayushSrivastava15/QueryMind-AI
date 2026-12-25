export type HardwareTierId = "entry" | "mid" | "high" | "workstation";
export type ModelLabel = "Lightweight" | "Balanced" | "Advanced" | "High-resource";
export type CapabilityLevel = "Basic" | "Good" | "Strong" | "Excellent";
export type SupportedRuntimeName = "Ollama" | "LM Studio";

export interface HardwareTierProfile {
  id: HardwareTierId;
  title: string;
  ramRange: string;
  gpuNote: string;
  focus: string;
  quantGuidance: string;
}

export interface CatalogueModel {
  id: string;
  name: string;
  provider: string;
  family: string;
  tier: HardwareTierId;
  label: ModelLabel;
  parameterSize: string;
  quantizations: string[];
  recommendedQuant: string;
  estimatedRam: string;
  estimatedVram: string;
  contextWindow: string;
  runtimes: SupportedRuntimeName[];
  ollamaTag: string;
  lmStudioQuery: string;
  sqlGeneration: CapabilityLevel;
  sqlDebugging: CapabilityLevel;
  schemaUnderstanding: CapabilityLevel;
  reasoning: CapabilityLevel;
  recommendationNote: string;
  strengths: string[];
  limitations: string[];
  useCases: string[];
  officialUrl: string;
}

export interface LocalRuntimeGuide {
  id: "ollama" | "lmstudio";
  name: string;
  role: string;
  baseUrl: string;
  description: string;
  downloadUrl: string;
  docsUrl: string;
  steps: string[];
}

export const HARDWARE_TIERS: HardwareTierProfile[] = [
  {
    id: "entry",
    title: "Entry-Level Systems",
    ramRange: "Around 8 GB RAM",
    gpuNote: "Limited or no dedicated GPU (CPU inference or integrated graphics)",
    focus: "Lightweight SQL assistance, simple SELECT queries, and quick syntax fixes",
    quantGuidance: "Use 4-bit quantized models (Q4_K_M or Q4_0) and shorter context windows (4K–8K).",
  },
  {
    id: "mid",
    title: "Mid-Range Systems",
    ramRange: "Around 16 GB RAM",
    gpuNote: "Integrated graphics or entry-level dedicated GPU (6–8 GB VRAM)",
    focus: "Everyday text-to-SQL generation, query explanation, and error correction",
    quantGuidance: "4-bit quantized 7B–9B models balance responsiveness and SQL accuracy well.",
  },
  {
    id: "high",
    title: "High-Performance Systems",
    ramRange: "Around 32 GB RAM",
    gpuNote: "Dedicated GPU preferred (12–24 GB VRAM) or Apple Silicon unified memory",
    focus: "Complex multi-table joins, schema understanding, and advanced SQL reasoning",
    quantGuidance: "4-bit to 5-bit quantized 14B–32B models offer strong precision for larger schemas.",
  },
  {
    id: "workstation",
    title: "Workstation Systems",
    ramRange: "Around 64 GB+ RAM",
    gpuNote: "High-VRAM GPU (24–48+ GB) or high-bandwidth unified memory workstation",
    focus: "Advanced analytical SQL, deep query optimization, and demanding reasoning workloads",
    quantGuidance: "Higher quantizations (Q5_K_M–Q8_0) or 32B–70B models depending on available memory.",
  },
];

export const MODEL_CATALOGUE: CatalogueModel[] = [
  {
    id: "qwen2.5-coder-3b",
    name: "Qwen2.5-Coder 3B",
    provider: "Alibaba (Qwen)",
    family: "Qwen2.5-Coder",
    tier: "entry",
    label: "Lightweight",
    parameterSize: "3B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~4–6 GB (estimated)",
    estimatedVram: "~2.5 GB (optional)",
    contextWindow: "32K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen2.5-coder:3b",
    lmStudioQuery: "Qwen2.5-Coder-3B-Instruct",
    sqlGeneration: "Good",
    sqlDebugging: "Good",
    schemaUnderstanding: "Basic",
    reasoning: "Basic",
    recommendationNote:
      "Estimated for systems with approximately 8 GB RAM when using Q4_K_M quantization.",
    strengths: [
      "Fast token generation even on CPU-only laptops",
      "Code-tuned training handles standard SQL syntax cleanly",
      "Very low memory footprint leaves room for OS and IDE",
    ],
    limitations: [
      "Less reliable on complex multi-CTE Oracle or PostgreSQL queries",
      "May need explicit schema reminders for ambiguous joins",
    ],
    useCases: [
      "Quick SELECT/INSERT/UPDATE drafts",
      "Simple SQL syntax fixes",
      "Offline laptops with tight memory budgets",
    ],
    officialUrl: "https://ollama.com/library/qwen2.5-coder",
  },
  {
    id: "qwen3-4b",
    name: "Qwen3 4B",
    provider: "Alibaba (Qwen)",
    family: "Qwen3",
    tier: "entry",
    label: "Lightweight",
    parameterSize: "4B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~5–7 GB (estimated)",
    estimatedVram: "~3–4 GB (optional)",
    contextWindow: "32K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen3:4b",
    lmStudioQuery: "Qwen3-4B",
    sqlGeneration: "Good",
    sqlDebugging: "Good",
    schemaUnderstanding: "Good",
    reasoning: "Good",
    recommendationNote:
      "Estimated for systems with approximately 8 GB RAM when using Q4_K_M quantization and moderate context.",
    strengths: [
      "Balanced general instruction following and structured output",
      "Optional reasoning mode helps double-check tricky WHERE clauses",
      "Compact download suitable for entry-level hardware",
    ],
    limitations: [
      "Reasoning traces add latency on slower CPUs",
      "Not suited for massive enterprise schemas with hundreds of tables",
    ],
    useCases: [
      "Lightweight text-to-SQL assistance",
      "Explaining unfamiliar queries in plain English",
      "General-purpose local assistant",
    ],
    officialUrl: "https://ollama.com/library/qwen3",
  },
  {
    id: "gemma3-4b",
    name: "Gemma 3 4B",
    provider: "Google",
    family: "Gemma",
    tier: "entry",
    label: "Lightweight",
    parameterSize: "4B",
    quantizations: ["Q4_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~5–7 GB (estimated)",
    estimatedVram: "~3.5 GB (optional)",
    contextWindow: "128K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "gemma3:4b",
    lmStudioQuery: "gemma-3-4b-it",
    sqlGeneration: "Basic",
    sqlDebugging: "Good",
    schemaUnderstanding: "Good",
    reasoning: "Good",
    recommendationNote:
      "Estimated for systems with approximately 8 GB RAM using Q4_K_M quantization; keep context trimmed on low-memory PCs.",
    strengths: [
      "Clear, concise natural-language query explanations",
      "Long theoretical context window support",
      "Responsive on modern integrated graphics",
    ],
    limitations: [
      "Not specialized specifically for SQL dialects",
      "Full 128K context requires far more memory than 8 GB",
    ],
    useCases: [
      "Query explanation and documentation",
      "Drafting straightforward reporting queries",
    ],
    officialUrl: "https://ollama.com/library/gemma3",
  },
  {
    id: "qwen2.5-coder-7b",
    name: "Qwen2.5-Coder 7B",
    provider: "Alibaba (Qwen)",
    family: "Qwen2.5-Coder",
    tier: "mid",
    label: "Balanced",
    parameterSize: "7B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~8–12 GB (estimated)",
    estimatedVram: "~5–6 GB (preferred)",
    contextWindow: "32K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen2.5-coder:7b",
    lmStudioQuery: "Qwen2.5-Coder-7B-Instruct",
    sqlGeneration: "Strong",
    sqlDebugging: "Strong",
    schemaUnderstanding: "Strong",
    reasoning: "Good",
    recommendationNote:
      "Suitable for systems with approximately 16 GB RAM when using Q4_K_M quantization.",
    strengths: [
      "Strong PostgreSQL and Oracle SQL syntax accuracy for its size",
      "Reliable JOIN, GROUP BY, and window-function generation",
      "Widely supported and fast across Ollama and LM Studio",
    ],
    limitations: [
      "Very complex multi-step analytical reasoning benefits from 14B+ models",
      "High context lengths increase memory usage noticeably",
    ],
    useCases: [
      "Everyday text-to-SQL in Query Studio",
      "Debugging schema mismatches and SQL errors",
      "Recommended default for 16 GB developer laptops",
    ],
    officialUrl: "https://ollama.com/library/qwen2.5-coder",
  },
  {
    id: "qwen3-8b",
    name: "Qwen3 8B",
    provider: "Alibaba (Qwen)",
    family: "Qwen3",
    tier: "mid",
    label: "Balanced",
    parameterSize: "8B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~9–13 GB (estimated)",
    estimatedVram: "~6 GB (preferred)",
    contextWindow: "32K–40K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen3:8b",
    lmStudioQuery: "Qwen3-8B",
    sqlGeneration: "Strong",
    sqlDebugging: "Strong",
    schemaUnderstanding: "Strong",
    reasoning: "Strong",
    recommendationNote:
      "Suitable for systems with approximately 16 GB RAM when using Q4_K_M quantization.",
    strengths: [
      "Strong step-by-step reasoning for filtering and aggregation logic",
      "Follows structured JSON/SQL output instructions reliably",
      "Great balance between explanation clarity and SQL accuracy",
    ],
    limitations: [
      "Thinking mode produces longer responses before returning final SQL",
      "Benefits noticeably from dedicated GPU or Apple Silicon",
    ],
    useCases: [
      "Balanced SQL generation + plain-English explanations",
      "Clarifying ambiguous user questions before generating SQL",
    ],
    officialUrl: "https://ollama.com/library/qwen3",
  },
  {
    id: "deepseek-r1-8b",
    name: "DeepSeek-R1 Distill 8B",
    provider: "DeepSeek",
    family: "DeepSeek-R1",
    tier: "mid",
    label: "Balanced",
    parameterSize: "8B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~9–13 GB (estimated)",
    estimatedVram: "~6 GB (preferred)",
    contextWindow: "32K–128K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "deepseek-r1:8b",
    lmStudioQuery: "DeepSeek-R1-Distill-Llama-8B",
    sqlGeneration: "Good",
    sqlDebugging: "Strong",
    schemaUnderstanding: "Good",
    reasoning: "Strong",
    recommendationNote:
      "Estimated for systems with approximately 16 GB RAM using Q4_K_M quantization.",
    strengths: [
      "Deliberate reasoning traces help catch logical bugs in WHERE/HAVING",
      "Helpful for analyzing why an existing query returns wrong counts",
    ],
    limitations: [
      "Verbose reasoning output increases latency and token usage",
      "Not specifically fine-tuned for Oracle-specific SQL quirks",
    ],
    useCases: [
      "Root-cause debugging of complex SQL logic errors",
      "Verifying edge cases in aggregations and NULL handling",
    ],
    officialUrl: "https://ollama.com/library/deepseek-r1",
  },
  {
    id: "llama3.1-8b",
    name: "Llama 3.1 8B",
    provider: "Meta",
    family: "Llama",
    tier: "mid",
    label: "Balanced",
    parameterSize: "8B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~8–12 GB (estimated)",
    estimatedVram: "~6 GB (preferred)",
    contextWindow: "128K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "llama3.1:8b",
    lmStudioQuery: "Meta-Llama-3.1-8B-Instruct",
    sqlGeneration: "Good",
    sqlDebugging: "Good",
    schemaUnderstanding: "Good",
    reasoning: "Good",
    recommendationNote:
      "Suitable for systems with approximately 16 GB RAM when using Q4_K_M quantization.",
    strengths: [
      "Mature ecosystem and stable OpenAI-compatible tool behavior",
      "Strong general language quality for schema summaries",
    ],
    limitations: [
      "Trails Qwen2.5-Coder 7B on strict dialect-specific SQL syntax",
      "Large context windows require substantial RAM beyond 16 GB",
    ],
    useCases: [
      "General database Q&A and documentation",
      "Standard PostgreSQL querying on mid-range hardware",
    ],
    officialUrl: "https://ollama.com/library/llama3.1",
  },
  {
    id: "qwen2.5-coder-14b",
    name: "Qwen2.5-Coder 14B",
    provider: "Alibaba (Qwen)",
    family: "Qwen2.5-Coder",
    tier: "high",
    label: "Advanced",
    parameterSize: "14B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~14–20 GB (estimated)",
    estimatedVram: "~10–12 GB (preferred)",
    contextWindow: "32K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen2.5-coder:14b",
    lmStudioQuery: "Qwen2.5-Coder-14B-Instruct",
    sqlGeneration: "Excellent",
    sqlDebugging: "Excellent",
    schemaUnderstanding: "Strong",
    reasoning: "Strong",
    recommendationNote:
      "Suitable for systems with approximately 32 GB RAM or a 12 GB+ dedicated GPU using Q4_K_M quantization.",
    strengths: [
      "High precision on PostgreSQL & Oracle dialect differences",
      "Handles CTEs, subqueries, window functions, and foreign-key joins reliably",
      "Fast enough for interactive Studio workflows on dedicated GPUs",
    ],
    limitations: [
      "Noticeably slower on CPU-only machines",
      "May need Q4 quantization to fit comfortably in 12 GB VRAM",
    ],
    useCases: [
      "Complex enterprise text-to-SQL",
      "Cross-table analytical reporting and refactoring",
    ],
    officialUrl: "https://ollama.com/library/qwen2.5-coder",
  },
  {
    id: "qwen3-14b",
    name: "Qwen3 14B",
    provider: "Alibaba (Qwen)",
    family: "Qwen3",
    tier: "high",
    label: "Advanced",
    parameterSize: "14B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~14–20 GB (estimated)",
    estimatedVram: "~10–12 GB (preferred)",
    contextWindow: "32K–40K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen3:14b",
    lmStudioQuery: "Qwen3-14B",
    sqlGeneration: "Excellent",
    sqlDebugging: "Strong",
    schemaUnderstanding: "Excellent",
    reasoning: "Excellent",
    recommendationNote:
      "Estimated for systems with approximately 32 GB RAM (or 12 GB+ VRAM GPU) with Q4_K_M quantization.",
    strengths: [
      "Strong reasoning across normalized schemas with many relationships",
      "Clear rationale when explaining AST warnings or query rewrites",
    ],
    limitations: [
      "Larger footprint and slower first-token time than 7B/8B models",
    ],
    useCases: [
      "Multi-step schema exploration",
      "High-accuracy SQL generation with reasoning checks",
    ],
    officialUrl: "https://ollama.com/library/qwen3",
  },
  {
    id: "deepseek-r1-14b",
    name: "DeepSeek-R1 Distill 14B",
    provider: "DeepSeek",
    family: "DeepSeek-R1",
    tier: "high",
    label: "Advanced",
    parameterSize: "14B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~14–20 GB (estimated)",
    estimatedVram: "~10–12 GB (preferred)",
    contextWindow: "32K–128K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "deepseek-r1:14b",
    lmStudioQuery: "DeepSeek-R1-Distill-Qwen-14B",
    sqlGeneration: "Strong",
    sqlDebugging: "Excellent",
    schemaUnderstanding: "Strong",
    reasoning: "Excellent",
    recommendationNote:
      "Estimated for systems with approximately 32 GB RAM or a 12 GB+ VRAM GPU using Q4_K_M quantization.",
    strengths: [
      "Strong analytical chain-of-thought for subtle query logic bugs",
      "Effective at decomposing multi-condition reporting requirements",
    ],
    limitations: [
      "Verbose reasoning chains lengthen wait times for simple lookups",
    ],
    useCases: [
      "Complex debugging and SQL correctness verification",
      "Analytical query planning",
    ],
    officialUrl: "https://ollama.com/library/deepseek-r1",
  },
  {
    id: "gemma3-12b",
    name: "Gemma 3 12B",
    provider: "Google",
    family: "Gemma",
    tier: "high",
    label: "Advanced",
    parameterSize: "12B",
    quantizations: ["Q4_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~12–18 GB (estimated)",
    estimatedVram: "~9–12 GB (preferred)",
    contextWindow: "128K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "gemma3:12b",
    lmStudioQuery: "gemma-3-12b-it",
    sqlGeneration: "Strong",
    sqlDebugging: "Strong",
    schemaUnderstanding: "Strong",
    reasoning: "Strong",
    recommendationNote:
      "Estimated for systems with approximately 32 GB RAM or 12 GB VRAM using Q4_K_M quantization.",
    strengths: [
      "Well-rounded instruction quality and concise explanations",
      "Good large-context headroom on higher-memory machines",
    ],
    limitations: [
      "General-purpose focus rather than pure code/SQL specialization",
    ],
    useCases: [
      "Schema documentation and clear SQL walkthroughs",
      "Balanced everyday analytical assistance",
    ],
    officialUrl: "https://ollama.com/library/gemma3",
  },
  {
    id: "qwen2.5-coder-32b",
    name: "Qwen2.5-Coder 32B",
    provider: "Alibaba (Qwen)",
    family: "Qwen2.5-Coder",
    tier: "workstation",
    label: "High-resource",
    parameterSize: "32B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~28–40 GB (estimated)",
    estimatedVram: "~22–24 GB (preferred)",
    contextWindow: "32K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen2.5-coder:32b",
    lmStudioQuery: "Qwen2.5-Coder-32B-Instruct",
    sqlGeneration: "Excellent",
    sqlDebugging: "Excellent",
    schemaUnderstanding: "Excellent",
    reasoning: "Excellent",
    recommendationNote:
      "Estimated for workstation systems with approximately 64 GB RAM or a 24 GB+ VRAM GPU using Q4_K_M quantization.",
    strengths: [
      "Top-tier open-weight SQL generation across Oracle and PostgreSQL",
      "Excellent adherence to strict schemas and complex nested CTEs",
      "Strong refactoring and performance-aware SQL rewriting",
    ],
    limitations: [
      "Heavy memory footprint — slow without substantial VRAM or unified memory",
      "Large download size (~20 GB+ at Q4_K_M)",
    ],
    useCases: [
      "Production-grade local SQL engineering",
      "Enterprise schemas with complex join graphs",
    ],
    officialUrl: "https://ollama.com/library/qwen2.5-coder",
  },
  {
    id: "qwen3-32b",
    name: "Qwen3 32B",
    provider: "Alibaba (Qwen)",
    family: "Qwen3",
    tier: "workstation",
    label: "High-resource",
    parameterSize: "32B",
    quantizations: ["Q4_K_M", "Q5_K_M", "Q8_0"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~28–40 GB (estimated)",
    estimatedVram: "~22–24 GB (preferred)",
    contextWindow: "32K–40K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "qwen3:32b",
    lmStudioQuery: "Qwen3-32B",
    sqlGeneration: "Excellent",
    sqlDebugging: "Excellent",
    schemaUnderstanding: "Excellent",
    reasoning: "Excellent",
    recommendationNote:
      "Estimated for workstation systems with approximately 64 GB RAM or a 24 GB+ VRAM GPU.",
    strengths: [
      "Combines top-tier reasoning with strong structured SQL synthesis",
      "Reliable multi-step query analysis and edge-case reasoning",
    ],
    limitations: [
      "High VRAM/RAM consumption and slower prompt evaluation on CPU",
    ],
    useCases: [
      "Advanced reasoning over complex database workloads",
      "High-stakes analytical query design",
    ],
    officialUrl: "https://ollama.com/library/qwen3",
  },
  {
    id: "llama3.3-70b",
    name: "Llama 3.3 70B",
    provider: "Meta",
    family: "Llama",
    tier: "workstation",
    label: "High-resource",
    parameterSize: "70B",
    quantizations: ["Q4_K_M", "Q5_K_M"],
    recommendedQuant: "Q4_K_M",
    estimatedRam: "~56–64+ GB (estimated)",
    estimatedVram: "~48 GB (preferred)",
    contextWindow: "128K tokens",
    runtimes: ["Ollama", "LM Studio"],
    ollamaTag: "llama3.3:70b",
    lmStudioQuery: "Llama-3.3-70B-Instruct",
    sqlGeneration: "Excellent",
    sqlDebugging: "Excellent",
    schemaUnderstanding: "Excellent",
    reasoning: "Excellent",
    recommendationNote:
      "Estimated for high-memory workstations (64 GB+ RAM or 48 GB VRAM) when using Q4_K_M quantization.",
    strengths: [
      "Strong broad reasoning, explanation clarity, and instruction fidelity",
      "Capable on large enterprise analytical workflows",
    ],
    limitations: [
      "Very large storage and memory requirement (~42 GB+ download)",
      "Impractical on standard laptops or single 24 GB GPUs",
    ],
    useCases: [
      "Dedicated AI workstation or shared internal inference server",
      "Heavy analytical reasoning without external API transmission",
    ],
    officialUrl: "https://ollama.com/library/llama3.3",
  },
];

export const LOCAL_RUNTIMES_INFO: LocalRuntimeGuide[] = [
  {
    id: "ollama",
    name: "Ollama",
    role: "Primary recommended runtime",
    baseUrl: "http://127.0.0.1:11434/v1",
    description:
      "Lightweight command-line and tray runtime for Windows, macOS, and Linux with one-command model downloads and an OpenAI-compatible local API.",
    downloadUrl: "https://ollama.com/download",
    docsUrl: "https://ollama.com/library",
    steps: [
      "Download and install Ollama from ollama.com/download.",
      "Open a terminal and run: ollama pull <model-tag> (for example, ollama pull qwen2.5-coder:7b).",
      "Ensure Ollama is running locally (default endpoint: http://127.0.0.1:11434/v1).",
      "Open Local AI or Installed Models in QueryMind AI, click Refresh, and connect your model.",
    ],
  },
  {
    id: "lmstudio",
    name: "LM Studio",
    role: "Additional supported runtime",
    baseUrl: "http://127.0.0.1:1234/v1",
    description:
      "Desktop GUI application for searching, quantizing, loading, and serving GGUF/MLX models with a built-in OpenAI-compatible local server.",
    downloadUrl: "https://lmstudio.ai",
    docsUrl: "https://lmstudio.ai/docs",
    steps: [
      "Download and install LM Studio from lmstudio.ai.",
      "Search for a GGUF model (such as Qwen2.5-Coder-7B-Instruct Q4_K_M) and download it inside LM Studio.",
      "Load the model and start the Local Server (default endpoint: http://127.0.0.1:1234/v1).",
      "Open Local AI or Installed Models in QueryMind AI, click Refresh, and connect the active model.",
    ],
  },
];

export function parseOllamaModelTag(rawName: string): {
  name: string;
  version: string;
} {
  const trimmed = rawName.trim();
  const idx = trimmed.lastIndexOf(":");
  if (idx <= 0 || idx === trimmed.length - 1) {
    return { name: trimmed, version: "default" };
  }
  return {
    name: trimmed.slice(0, idx),
    version: trimmed.slice(idx + 1),
  };
}
