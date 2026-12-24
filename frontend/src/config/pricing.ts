export interface PricingTier {
  id: "free-trial" | "byok" | "local-ai";
  name: string;
  tagline: string;
  /** Configure commercial pricing here without modifying layout components. */
  priceLabel: string;
  billingNote: string;
  recommended?: boolean;
  ctaLabel: string;
  ctaTo: string;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "free-trial",
    name: "Free / Trial",
    tagline: "Managed cloud workspace to evaluate natural-language SQL safely.",
    priceLabel: "Configurable",
    billingNote: "Starter allocation · No card required",
    ctaLabel: "Start Free",
    ctaTo: "/login?mode=signup",
    features: [
      "Managed QueryMind AI inference",
      "Oracle & PostgreSQL dialect SQL",
      "Deterministic AST safety validation",
      "Multi-tab SQL editor with SSE timeline",
    ],
  },
  {
    id: "byok",
    name: "BYOK",
    tagline: "Bring your own API keys with encrypted credential handling.",
    priceLabel: "Configurable",
    billingNote: "Billed directly by your AI provider",
    recommended: true,
    ctaLabel: "Get Started",
    ctaTo: "/login?mode=signup",
    features: [
      "Connect your own model provider keys",
      "Encrypted credential storage",
      "Explicit approval before execution",
      "Tenant-aware database isolation",
    ],
  },
  {
    id: "local-ai",
    name: "Local AI",
    tagline: "Run models entirely on your own machine for private workflows.",
    priceLabel: "Configurable",
    billingNote: "Self-hosted via Ollama or LM Studio",
    ctaLabel: "Download Desktop",
    ctaTo: "/downloads",
    features: [
      "Ollama & LM Studio integration",
      "Windows and macOS desktop builds",
      "Persistent local SQL workspace",
      "Full AST validation on local runs",
    ],
  },
];
