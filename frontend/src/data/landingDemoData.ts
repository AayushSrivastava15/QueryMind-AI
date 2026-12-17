import type { DemoQueryScenario, FeatureItem, WorkflowStep } from "../types/landing";

export const HERO_AI_STEPS = [
  "Understanding the request",
  "Analyzing database schema",
  "Generating SQL",
  "Validating query",
  "Query ready for execution",
] as const;

export const HERO_DEMO_DATA = {
  question: "Show me the top 5 customers by total purchase amount.",
  oracleSql: `SELECT c.customer_id,
       c.full_name,
       COUNT(o.order_id) AS order_count,
       SUM(o.total_amount) AS total_spent
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE o.status = 'COMPLETED'
GROUP BY c.customer_id, c.full_name
ORDER BY total_spent DESC
FETCH FIRST 5 ROWS ONLY;`,
  postgresqlSql: `SELECT c.customer_id,
       c.full_name,
       COUNT(o.order_id) AS order_count,
       SUM(o.total_amount) AS total_spent
FROM public.customers c
JOIN public.orders o ON o.customer_id = c.customer_id
WHERE o.status = 'COMPLETED'
GROUP BY c.customer_id, c.full_name
ORDER BY total_spent DESC
LIMIT 5;`,
  columns: [
    { key: "full_name", label: "Customer" },
    { key: "order_count", label: "Orders", align: "right" as const },
    { key: "total_spent", label: "Total Spent", align: "right" as const },
  ],
  rows: [
    { full_name: "Northstar Logistics", order_count: 42, total_spent: "$148,920", chartPct: 100 },
    { full_name: "Vanguard Retail Group", order_count: 37, total_spent: "$126,410", chartPct: 85 },
    { full_name: "Meridian BioLabs", order_count: 29, total_spent: "$104,880", chartPct: 70 },
    { full_name: "Apex Manufacturing", order_count: 24, total_spent: "$89,350", chartPct: 60 },
    { full_name: "Solstice Energy Co.", order_count: 19, total_spent: "$74,190", chartPct: 50 },
  ],
};

export const INTERACTIVE_DEMO_SCENARIOS: DemoQueryScenario[] = [
  {
    id: "top-departments",
    label: "Top 5 departments by employee count",
    dialect: "oracle",
    dialectLabel: "Oracle SQL",
    question: "Find the top 5 departments by employee count.",
    sql: `SELECT department_name, COUNT(*) AS employee_count
FROM employees
GROUP BY department_name
ORDER BY employee_count DESC
FETCH FIRST 5 ROWS ONLY;`,
    referencedTables: ["employees"],
    validationSummary: "AST Validated · SELECT Only · Read-Only Policy Passed",
    executionTimeMs: 38,
    columns: [
      { key: "department_name", label: "Department" },
      { key: "employee_count", label: "Employee Count", align: "right" },
    ],
    rows: [
      { department_name: "Engineering", employee_count: 142 },
      { department_name: "Customer Success", employee_count: 86 },
      { department_name: "Product & Design", employee_count: 54 },
      { department_name: "Data & Analytics", employee_count: 41 },
      { department_name: "Finance & Legal", employee_count: 28 },
    ],
  },
  {
    id: "monthly-revenue-pg",
    label: "Monthly revenue by region (PostgreSQL)",
    dialect: "postgresql",
    dialectLabel: "PostgreSQL",
    question: "Summarize completed revenue by sales region for Q4.",
    sql: `SELECT r.region_name,
       COUNT(o.order_id) AS completed_orders,
       ROUND(SUM(o.total_amount), 2) AS net_revenue
FROM sales.orders o
JOIN sales.regions r ON r.region_id = o.region_id
WHERE o.status = 'COMPLETED'
  AND o.ordered_at >= '2026-10-01'
GROUP BY r.region_name
ORDER BY net_revenue DESC
LIMIT 5;`,
    referencedTables: ["sales.orders", "sales.regions"],
    validationSummary: "AST Validated · SELECT Only · Read-Only Transaction",
    executionTimeMs: 44,
    columns: [
      { key: "region_name", label: "Region" },
      { key: "completed_orders", label: "Orders", align: "right" },
      { key: "net_revenue", label: "Net Revenue", align: "right" },
    ],
    rows: [
      { region_name: "North America", completed_orders: 1240, net_revenue: "$412,890.00" },
      { region_name: "Europe West", completed_orders: 985, net_revenue: "$329,410.50" },
      { region_name: "Asia Pacific", completed_orders: 742, net_revenue: "$251,780.00" },
      { region_name: "Latin America", completed_orders: 318, net_revenue: "$98,120.25" },
    ],
  },
  {
    id: "low-stock-oracle",
    label: "Products below reorder threshold (Oracle)",
    dialect: "oracle",
    dialectLabel: "Oracle SQL",
    question: "Which active products are below their reorder threshold?",
    sql: `SELECT p.sku,
       p.product_name,
       i.quantity_on_hand,
       p.reorder_level
FROM products p
JOIN inventory i ON i.product_id = p.product_id
WHERE p.is_active = 'Y'
  AND i.quantity_on_hand < p.reorder_level
ORDER BY (p.reorder_level - i.quantity_on_hand) DESC
FETCH FIRST 5 ROWS ONLY;`,
    referencedTables: ["products", "inventory"],
    validationSummary: "AST Validated · SELECT Only · Schema Objects Verified",
    executionTimeMs: 31,
    columns: [
      { key: "sku", label: "SKU" },
      { key: "product_name", label: "Product" },
      { key: "quantity_on_hand", label: "On Hand", align: "right" },
      { key: "reorder_level", label: "Reorder Level", align: "right" },
    ],
    rows: [
      { sku: "QM-4402", product_name: "NVMe Storage Node", quantity_on_hand: 6, reorder_level: 25 },
      { sku: "QM-1189", product_name: "Rack Switch 24P", quantity_on_hand: 11, reorder_level: 20 },
      { sku: "QM-3094", product_name: "Redundant PSU 850W", quantity_on_hand: 14, reorder_level: 20 },
      { sku: "QM-7721", product_name: "Fiber Transceiver SFP+", quantity_on_hand: 38, reorder_level: 40 },
    ],
  },
];

export const FEATURE_ITEMS: FeatureItem[] = [
  {
    id: "nl-to-sql",
    title: "Natural Language to SQL",
    description: "Convert ordinary questions into database-specific queries tailored to your schema.",
    tag: "Core Engine",
    span: "wide",
    accent: "violet",
    previewSnippet: `"Top 5 customers by spend" → SELECT ... FETCH FIRST 5 ROWS ONLY`,
  },
  {
    id: "schema-understanding",
    title: "Intelligent Schema Understanding",
    description: "Understand tables, columns, foreign-key relationships, and database structure automatically.",
    tag: "Schema Linking",
    span: "standard",
    accent: "teal",
  },
  {
    id: "sql-validation",
    title: "SQL Validation",
    description: "Parse and review generated SQL through deterministic AST rules before execution.",
    tag: "AST Policy",
    span: "standard",
    accent: "violet",
  },
  {
    id: "secure-execution",
    title: "Secure Query Execution",
    description: "Apply least-privilege permissions, execution limits, and explicit user approval controls.",
    tag: "Human Gate",
    span: "wide",
    accent: "teal",
    previewSnippet: "PENDING_APPROVAL → APPROVED → Pre-Execution Revalidation → Execute",
  },
  {
    id: "interactive-analytics",
    title: "Interactive Analytics",
    description: "Transform query results into charts, paginated tables, and understandable insights.",
    tag: "Visualization",
    span: "standard",
    accent: "teal",
  },
  {
    id: "conversational-followups",
    title: "Conversational Follow-ups",
    description: "Ask refined follow-up questions while preserving active connection and query context.",
    tag: "Context",
    span: "standard",
    accent: "violet",
  },
  {
    id: "query-history",
    title: "Query History",
    description: "Revisit previous questions, generated SQL revisions, approval events, and outcomes.",
    tag: "Audit Trail",
    span: "standard",
    accent: "violet",
  },
  {
    id: "multi-database",
    title: "Multi-Database Support",
    description: "Work seamlessly with Oracle Database and PostgreSQL through one unified interface.",
    tag: "Oracle & PG",
    span: "standard",
    accent: "teal",
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    step: "01",
    title: "Connect Your Database",
    description: "Connect your Oracle or PostgreSQL database.",
    detail: "Structured connection settings with TLS support and scoped permissions.",
  },
  {
    step: "02",
    title: "Ask in Natural Language",
    description: "Describe the information you want.",
    detail: "Ask business questions or follow-ups without memorizing table joins.",
  },
  {
    step: "03",
    title: "Generate and Validate SQL",
    description: "AI analyzes the schema and generates SQL for review.",
    detail: "AST parsing and deterministic policy checks inspect every statement first.",
  },
  {
    step: "04",
    title: "Execute and Visualize",
    description: "Approve execution and explore the results.",
    detail: "Grant explicit approval and inspect tabular results and visual breakdowns.",
  },
];
