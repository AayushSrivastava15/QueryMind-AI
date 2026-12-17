import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "../../lib/utils";

export const Dialog = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;
export const DialogClose = BaseDialog.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  ...props
}: ComponentPropsWithoutRef<typeof BaseDialog.Popup> & {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <BaseDialog.Popup
          className={cn(
            "relative w-full max-w-lg rounded-xl border border-white/12 bg-[#0D1220] p-6 text-[#F5F7FF] shadow-2xl transition-all data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
            className,
          )}
          {...props}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <BaseDialog.Title className="font-[var(--font-display)] text-lg font-semibold text-[#F5F7FF]">
                {title}
              </BaseDialog.Title>
              {description ? (
                <BaseDialog.Description className="mt-1 text-sm text-[#929CB2]">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </div>
            <BaseDialog.Close
              aria-label="Close dialog"
              className="rounded-md p-1.5 text-[#929CB2] transition-colors hover:bg-white/10 hover:text-[#F5F7FF] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </BaseDialog.Close>
          </div>
          <div className="mt-5">{children}</div>
        </BaseDialog.Popup>
      </div>
    </BaseDialog.Portal>
  );
}
