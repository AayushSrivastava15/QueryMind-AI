import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "../../lib/utils";
import { useTheme, type ThemePreference } from "./ThemeProvider";

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeSegmentedControl({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      className={cn(
        "inline-flex items-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-0.5",
        className,
      )}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            onClick={() => setPreference(value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              active
                ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeCycleButton({ className }: { className?: string }) {
  const { preference, resolvedTheme, setPreference } = useTheme();

  const handleCycle = () => {
    const order: ThemePreference[] = ["light", "dark", "system"];
    const next = order[(order.indexOf(preference) + 1) % order.length];
    setPreference(next);
  };

  const Icon = preference === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;
  const label = `Theme: ${preference === "system" ? `System (${resolvedTheme})` : preference} — click to switch`;

  return (
    <button
      type="button"
      onClick={handleCycle}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-text-secondary)] transition-colors hover:border-[var(--qm-border-strong)] hover:text-[var(--qm-text)] cursor-pointer",
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}
