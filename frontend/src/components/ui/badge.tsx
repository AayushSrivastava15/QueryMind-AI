import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight",
  {
    variants: {
      variant: {
        default:
          "border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-text-secondary)]",
        accent:
          "border-[var(--qm-accent)]/30 bg-[var(--qm-accent-soft)] text-[var(--qm-accent)]",
        teal:
          "border-[var(--qm-success)]/30 bg-[var(--qm-success-soft)] text-[var(--qm-success)]",
        amber:
          "border-[var(--qm-warning)]/30 bg-[var(--qm-warning-soft)] text-[var(--qm-warning)]",
        danger:
          "border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] text-[var(--qm-error)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
