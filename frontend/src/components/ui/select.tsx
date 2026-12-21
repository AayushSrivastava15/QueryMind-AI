import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string = string> {
  id?: string;
  name?: string;
  value: T;
  onValueChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function Select<T extends string = string>({
  id,
  name,
  value,
  onValueChange,
  options,
  placeholder = "Select an option",
  disabled = false,
  className,
  ariaLabel,
}: SelectProps<T>) {
  const selected = options.find((opt) => opt.value === value);

  return (
    <BaseSelect.Root
      name={name}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null && next !== undefined) {
          onValueChange(next as T);
        }
      }}
    >
      <BaseSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "qm-input flex min-h-[38px] items-center justify-between gap-2 px-3 py-2 text-left text-sm cursor-pointer data-[popup-open]:border-[var(--qm-accent)] data-[popup-open]:ring-2 data-[popup-open]:ring-[var(--qm-accent-soft)]",
          className,
        )}
      >
        <BaseSelect.Value className="truncate text-[var(--qm-text)]">
          {selected ? selected.label : placeholder}
        </BaseSelect.Value>
        <BaseSelect.Icon className="shrink-0 text-[var(--qm-text-secondary)]">
          <ChevronDown className="h-4 w-4 transition-transform duration-150" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner
          sideOffset={6}
          align="start"
          className="z-[70] outline-none"
        >
          <BaseSelect.Popup className="max-h-72 min-w-[var(--anchor-width)] overflow-y-auto rounded-lg border border-[var(--qm-border-strong)] bg-[var(--qm-surface-elevated)] p-1 text-[var(--qm-text)] shadow-[var(--qm-shadow-lg)] outline-none transition-all data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0">
            <BaseSelect.List className="space-y-0.5">
              {options.map((opt) => (
                <BaseSelect.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm text-[var(--qm-text)] outline-none transition-colors data-[highlighted]:bg-[var(--qm-accent-soft)] data-[selected]:font-medium data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
                >
                  <div className="min-w-0">
                    <BaseSelect.ItemText className="block truncate">
                      {opt.label}
                    </BaseSelect.ItemText>
                    {opt.description ? (
                      <span className="mt-0.5 block truncate text-xs font-normal text-[var(--qm-text-secondary)]">
                        {opt.description}
                      </span>
                    ) : null}
                  </div>
                  <BaseSelect.ItemIndicator className="shrink-0 text-[var(--qm-accent)]">
                    <Check className="h-4 w-4" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
