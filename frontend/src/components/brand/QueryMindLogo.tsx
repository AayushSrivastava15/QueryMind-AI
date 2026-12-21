import { cn } from "../../lib/utils";

export function QueryMindLogo({
  className,
  showText = true,
  size = "md",
}: {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md";
}) {
  const iconSize = size === "sm" ? "h-6 w-6" : "h-7 w-7";

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={cn(iconSize, "shrink-0")}
      >
        <rect
          width="32"
          height="32"
          rx="8"
          className="fill-[var(--qm-bg-secondary)]"
        />
        <rect
          x="0.75"
          y="0.75"
          width="30.5"
          height="30.5"
          rx="7.25"
          className="stroke-[var(--qm-border-strong)]"
        />
        <ellipse
          cx="14.5"
          cy="9.5"
          rx="7"
          ry="2.6"
          className="stroke-[var(--qm-accent)]"
          strokeWidth="1.8"
        />
        <path
          d="M7.5 9.5v5.2c0 1.44 3.13 2.6 7 2.6s7-1.16 7-2.6V9.5"
          className="stroke-[var(--qm-accent)]"
          strokeWidth="1.8"
        />
        <path
          d="M7.5 14.7v5.2c0 1.44 3.13 2.6 7 2.6 1.72 0 3.3-.23 4.52-.62"
          className="stroke-[var(--qm-accent)]"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M23.5 16.5l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1 1.1-2.7z"
          className="fill-[var(--qm-success)]"
        />
      </svg>
      {showText ? (
        <span className="font-[var(--font-display)] text-[15px] font-semibold tracking-tight text-[var(--qm-text)]">
          QueryMind <span className="text-[var(--qm-accent)]">AI</span>
        </span>
      ) : null}
    </span>
  );
}
