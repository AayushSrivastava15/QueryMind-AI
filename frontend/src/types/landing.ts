export type DatabaseDialect = "oracle" | "postgresql";

export interface DemoColumn {
  key: string;
  label: string;
  align?: "left" | "right";
}

export interface DemoQueryScenario {
  id: string;
  label: string;
  dialect: DatabaseDialect;
  dialectLabel: string;
  question: string;
  sql: string;
  referencedTables: string[];
  validationSummary: string;
  executionTimeMs: number;
  columns: DemoColumn[];
  rows: Record<string, string | number>[];
}

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  span: "wide" | "standard";
  accent: "violet" | "teal";
  previewSnippet?: string;
}

export interface WorkflowStep {
  step: string;
  title: string;
  description: string;
  detail: string;
}
