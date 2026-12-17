import { Braces, Database, Layers, Server } from "lucide-react";
import { Badge } from "../ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { SqlEditor } from "../visualizations/SqlEditor";

const STACK_TECH = [
  "React",
  "TypeScript",
  "Spring Boot",
  "Java",
  "Oracle Database",
  "PostgreSQL",
] as const;

const SAMPLE_SCHEMA_SQL = `-- Canonical Schema Context (Minimized)
customers (customer_id PK, full_name, segment)
orders    (order_id PK, customer_id FK -> customers.customer_id, total_amount, status)`;

const SAMPLE_API_JSON = `{
  "endpoint": "POST /api/v1/query/generate",
  "dialect": "oracle",
  "question": "Top 5 customers by total purchase amount",
  "validation": {
    "operation": "SELECT",
    "status": "APPROVED_FOR_PREVIEW",
    "requiresUserApproval": true
  }
}`;

export function DeveloperSection() {
  return (
    <section id="developer" className="border-b border-[rgba(255,255,255,0.09)] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="font-[var(--font-mono)] text-xs uppercase tracking-widest text-[#B8A8FF]">
              Engineering Foundation
            </span>
            <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-4xl">
              Built for the people who work with data.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#929CB2]">
              Designed with a modular Spring Boot backend, strict TypeScript frontend, and
              database-specific adapters so Oracle and PostgreSQL differences are handled
              explicitly.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {STACK_TECH.map((tech) => (
                <Badge key={tech} variant="default" className="px-3 py-1 text-xs text-[#F5F7FF]">
                  {tech}
                </Badge>
              ))}
            </div>

            <div className="mt-7 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/8 bg-[#0D1220] p-3.5">
                <Server className="h-4 w-4 text-[#8B7CFF]" />
                <div className="mt-2 font-semibold text-[#F5F7FF]">Modular Backend</div>
                <p className="mt-1 text-[#929CB2]">
                  Java 21 &amp; Spring Boot service boundaries separating AI from SQL governance.
                </p>
              </div>
              <div className="rounded-xl border border-white/8 bg-[#0D1220] p-3.5">
                <Database className="h-4 w-4 text-[#39D5C8]" />
                <div className="mt-2 font-semibold text-[#F5F7FF]">Isolated Adapters</div>
                <p className="mt-1 text-[#929CB2]">
                  Dedicated Oracle and PostgreSQL dialect handling without shared assumptions.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[rgba(255,255,255,0.09)] bg-[#0D1220] p-5 lg:col-span-7">
            <Tabs defaultValue="schema">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <TabsList>
                  <TabsTrigger value="schema">
                    <Layers className="h-3.5 w-3.5" />
                    Schema Context
                  </TabsTrigger>
                  <TabsTrigger value="api">
                    <Braces className="h-3.5 w-3.5" />
                    API Contract
                  </TabsTrigger>
                </TabsList>
                <span className="font-[var(--font-mono)] text-[11px] text-[#929CB2]">
                  Illustrative Representation
                </span>
              </div>

              <TabsContent value="schema">
                <SqlEditor sql={SAMPLE_SCHEMA_SQL} dialectLabel="Schema Relationships" />
              </TabsContent>

              <TabsContent value="api">
                <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#080B12] p-4 font-[var(--font-mono)] text-xs leading-6 text-[#F5F7FF]">
                  <pre className="m-0 whitespace-pre">{SAMPLE_API_JSON}</pre>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </section>
  );
}
