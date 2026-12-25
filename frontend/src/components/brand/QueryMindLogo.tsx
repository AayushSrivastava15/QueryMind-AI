import { cn } from "../../lib/utils";
import { QueryMindCubeIcon } from "../landing/BrandLogo";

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
      <QueryMindCubeIcon className={cn(iconSize, "shrink-0 text-[var(--qm-text)]")} />
      {showText ? (
        <span className="font-[var(--font-display)] text-[15px] font-semibold tracking-tight text-[var(--qm-text)]">
          QueryMind <span className="text-[var(--qm-accent-secondary)]">AI</span>
        </span>
      ) : null}
    </span>
  );
}
