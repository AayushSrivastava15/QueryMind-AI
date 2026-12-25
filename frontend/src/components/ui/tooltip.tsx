import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export const TooltipProvider = BaseTooltip.Provider;

export function Tooltip({
  content,
  children,
  className,
  side = "top",
  disabled = false,
}: {
  content: string;
  children: ReactNode;
  className?: string;
  side?: "top" | "right" | "bottom" | "left";
  disabled?: boolean;
}) {
  if (disabled || !content) {
    return <>{children}</>;
  }

  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={<span className="inline-flex">{children}</span>} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={8} className="z-[80]">
          <BaseTooltip.Popup
            className={cn(
              "z-[80] max-w-xs rounded-md border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--qm-text)] shadow-[var(--qm-shadow-md)]",
              className,
            )}
          >
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
