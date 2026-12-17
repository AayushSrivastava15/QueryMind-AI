import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "../ui/button";

export function FinalCTA() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% 50%, rgba(139,124,255,0.14) 0%, rgba(57,213,200,0.05) 55%, transparent 80%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F5F7FF] sm:text-5xl sm:leading-[1.12]">
          Your data has answers.
          <br />
          <span className="bg-gradient-to-r from-[#B8A8FF] to-[#39D5C8] bg-clip-text text-transparent">
            Start asking better questions.
          </span>
        </h2>

        <p className="mx-auto mt-5 max-w-xl text-base text-[#929CB2] sm:text-lg">
          Experience a smarter way to explore databases, generate SQL and understand your data.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <Link to="/status" className={buttonVariants({ variant: "primary", size: "lg" })}>
            Get Started
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#features" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            Explore Features
          </a>
        </div>
      </div>
    </section>
  );
}
