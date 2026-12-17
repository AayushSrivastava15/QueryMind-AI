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
  const iconSize = size === "sm" ? "h-7 w-7" : "h-8 w-8";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={cn(iconSize, "shrink-0")}
      >
        <rect width="32" height="32" rx="8" fill="#121A2B" />
        <rect
          x="0.5"
          y="0.5"
          width="31"
          height="31"
          rx="7.5"
          stroke="rgba(255,255,255,0.14)"
        />
        <ellipse cx="14.5" cy="9.5" rx="7" ry="2.6" stroke="#8B7CFF" strokeWidth="1.7" />
        <path
          d="M7.5 9.5v5.2c0 1.44 3.13 2.6 7 2.6s7-1.16 7-2.6V9.5"
          stroke="#8B7CFF"
          strokeWidth="1.7"
        />
        <path
          d="M7.5 14.7v5.2c0 1.44 3.13 2.6 7 2.6 1.72 0 3.3-.23 4.52-.62"
          stroke="#8B7CFF"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M23.5 16.5l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1 1.1-2.7z"
          fill="#39D5C8"
        />
      </svg>
      {showText ? (
        <span className="font-[var(--font-display)] text-base font-semibold tracking-tight text-[#F5F7FF]">
          QueryMind <span className="text-[#B8A8FF]">AI</span>
        </span>
      ) : null}
    </span>
  );
}
