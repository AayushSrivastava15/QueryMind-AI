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
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(iconSize, "shrink-0")}
      >
        <rect x="2" y="2" width="60" height="60" rx="15" fill="#111927" />
        <rect
          x="2.75"
          y="2.75"
          width="58.5"
          height="58.5"
          rx="14.25"
          stroke="rgba(182, 208, 226, 0.24)"
          strokeWidth="1.5"
        />
        <path
          d="M41.2 19.6C38.6 18.2 35.1 17.5 31.2 17.5C23.5 17.5 17.2 20.5 17.2 24.2C17.2 27.9 23.5 30.9 31.2 30.9C38.9 30.9 45.2 27.9 45.2 24.2"
          stroke="#B5CFE3"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M17.2 24.2V34.1C17.2 37.8 23.5 40.8 31.2 40.8C38.9 40.8 45.2 37.8 45.2 34.1V24.2"
          stroke="#B5CFE3"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M17.2 34.1V43.8C17.2 47.5 23.5 50.5 31.2 50.5C38.9 50.5 45.2 47.5 45.2 43.8V34.1"
          stroke="#B5CFE3"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M17.2 32.1C19.6 35 25 36.8 31.2 36.8C37.4 36.8 42.8 35 45.2 32.1"
          stroke="#B5CFE3"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M17.2 41.8C19.6 44.7 25 46.5 31.2 46.5C37.4 46.5 42.8 44.7 45.2 41.8"
          stroke="#B5CFE3"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="40.6" cy="27.4" r="2.8" fill="#B5CFE3" />
        <path d="M41.8 26.2L46.1 21.8" stroke="#B5CFE3" strokeWidth="2.4" strokeLinecap="round" />
        <path
          d="M47.6 15.6L49.15 20.1L53.65 21.65L49.15 23.2L47.6 27.7L46.05 23.2L41.55 21.65L46.05 20.1L47.6 15.6Z"
          fill="#B5CFE3"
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
