import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B7CFF]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080B12] disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.98]",
  {
    variants: {
      variant: {
        primary:
          "bg-[#8B7CFF] text-[#080B12] font-semibold shadow-[0_0_24px_rgba(139,124,255,0.28)] hover:bg-[#9E92FF] hover:shadow-[0_0_30px_rgba(139,124,255,0.42)]",
        secondary:
          "bg-[#121A2B] text-[#F5F7FF] border border-white/10 hover:border-white/20 hover:bg-[#172238]",
        ghost: "text-[#929CB2] hover:text-[#F5F7FF] hover:bg-white/5",
        outline:
          "border border-[#8B7CFF]/35 bg-[#8B7CFF]/10 text-[#B8A8FF] hover:bg-[#8B7CFF]/20 hover:border-[#8B7CFF]/55",
        teal: "border border-[#39D5C8]/35 bg-[#39D5C8]/12 text-[#39D5C8] hover:bg-[#39D5C8]/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-6 text-sm",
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
