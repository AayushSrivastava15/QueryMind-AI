import { WORKFLOW_STEPS } from "../../data/landingDemoData";
import { WorkflowTimeline } from "../visualizations/WorkflowTimeline";

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-b border-[rgba(255,255,255,0.09)] bg-[#0D1220]/45 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-[var(--font-mono)] text-xs uppercase tracking-widest text-[#B8A8FF]">
            How It Works
          </span>
          <h2 className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-4xl">
            Four controlled steps from question to insight.
          </h2>
          <p className="mt-3 text-base text-[#929CB2]">
            AI assists with schema discovery and SQL drafting while deterministic validation and
            human approval remain in control.
          </p>
        </div>

        <div className="mt-12">
          <WorkflowTimeline steps={WORKFLOW_STEPS} />
        </div>
      </div>
    </section>
  );
}
