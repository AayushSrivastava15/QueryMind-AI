import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight",
  {
    variants: {
      variant: {
        default: "border-white/10 bg-[#121A2B] text-[#929CB2]",
        accent: "border-[#8B7CFF]/35 bg-[#8B7CFF]/12 text-[#B8A8FF]",
        teal: "border-[#39D5C8]/30 bg-[#39D5C8]/10 text-[#39D5C8]",
        amber: "border-amber-400/30 bg-amber-400/10 text-amber-300",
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
