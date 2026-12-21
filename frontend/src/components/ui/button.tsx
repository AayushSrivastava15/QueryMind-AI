import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--qm-accent)]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--qm-bg)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.99]",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--qm-accent)] text-[var(--qm-accent-fg)] font-medium shadow-[var(--qm-shadow-sm)] hover:bg-[var(--qm-accent-hover)]",
        secondary:
          "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] border border-[var(--qm-border)] hover:border-[var(--qm-border-strong)] hover:bg-[var(--qm-bg-secondary)]",
        ghost:
          "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)] hover:bg-[var(--qm-accent-soft)]",
        outline:
          "border border-[var(--qm-accent)]/40 bg-[var(--qm-accent-soft)] text-[var(--qm-accent)] hover:bg-[var(--qm-accent)]/20",
        teal:
          "border border-[var(--qm-success)]/35 bg-[var(--qm-success-soft)] text-[var(--qm-success)] hover:opacity-90",
        danger:
          "bg-[var(--qm-error)] text-white hover:opacity-90",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 text-sm",
        lg: "h-10 px-5 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
