import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

/**
 * React Bits-inspired controlled gradient text accent.
 */
export function GradientText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "bg-gradient-to-r from-[#F5F7FF] via-[#B8A8FF] to-[#39D5C8] bg-clip-text text-transparent",
        className,
      )}
    >
      {children}
    </span>
  );
}
