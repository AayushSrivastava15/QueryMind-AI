import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { ArrowRight, Info } from "lucide-react";
import { cn } from "../../lib/utils";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

const defaultFormat = (n: number) => Math.round(n).toLocaleString("en-US");

function fillY(value: number, max: number): number {
  if (max <= 0) return 100;
  return (1 - Math.min(1, Math.max(0, value) / max)) * 100;
}

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) {
        setSize({
          w: entry.contentRect.width,
          h: entry.contentRect.height,
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, size] as const;
}

function InfoDot({ text }: { text: string }) {
  return (
    <span
      className="inline-grid place-items-center rounded-full text-[var(--qm-text-muted)]"
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
    >
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

/** Animated numeric count-up respecting reduced-motion preference. */
export function CorbelCount({
  value,
  format = defaultFormat,
  duration = 0.9,
  delay = 0,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) => format(v));

  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, {
      duration,
      delay,
      ease: [0.33, 1, 0.68, 1],
    });
    return () => controls.stop();
  }, [value, duration, delay, reduce, mv]);

  return (
    <motion.span className={cn("tabular-nums", className)}>{text}</motion.span>
  );
}

/** Equal-column sliding-pill segmented control with ArrowLeft/ArrowRight navigation. */
export function CorbelSegmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  tabs = false,
  className,
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  tabs?: boolean;
  className?: string;
}) {
  const activeIdx = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );
  const reduce = useReducedMotion();

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIdx =
      (activeIdx + (event.key === "ArrowRight" ? 1 : items.length - 1)) %
      items.length;
    const next = items[nextIdx];
    if (!next) return;
    onChange(next.id);
    const buttons = event.currentTarget.querySelectorAll("button");
    buttons[nextIdx]?.focus();
  };

  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "relative inline-grid auto-cols-fr grid-flow-col rounded-full border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-[3px]",
        className,
      )}
    >
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${Math.max(1, items.length)})` }}
        aria-hidden="true"
      >
        <motion.span
          className="block h-full rounded-full border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] shadow-[var(--qm-shadow-sm)]"
          initial={false}
          animate={{ x: `${activeIdx * 100}%` }}
          transition={reduce ? { duration: 0 } : { duration: 0.45, ease: EXPO }}
        />
      </span>
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? selected : undefined}
            aria-pressed={tabs ? undefined : selected}
            tabIndex={tabs && !selected ? -1 : 0}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative z-[1] inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors",
              small ? "h-6 px-2.5 text-[11px]" : "h-7 px-3 text-xs",
              selected
                ? "text-[var(--qm-text)]"
                : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]",
            )}
          >
            {item.label}
            {item.count !== undefined ? (
              <span
                className={cn(
                  "min-w-[18px] rounded-full px-1 text-center text-[10px] font-semibold leading-[16px] tabular-nums transition-colors",
                  selected
                    ? "bg-[var(--qm-accent)] text-[var(--qm-accent-fg)]"
                    : "bg-[var(--qm-accent-soft)] text-[var(--qm-text-muted)]",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Monochrome Corbel KPI tile with animated count-up, right visual slot, and footer link. */
export function CorbelKpiTile({
  index = 0,
  variant = "surface",
  label,
  infoTip,
  value,
  format = defaultFormat,
  subtitle,
  footerLabel,
  onFooterClick,
  visual,
}: {
  index?: number;
  variant?: "hero" | "surface";
  label: string;
  infoTip: string;
  value: number;
  format?: (n: number) => string;
  subtitle: string;
  footerLabel?: string;
  onFooterClick?: () => void;
  visual?: ReactNode;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.article
      className={cn(
        variant === "hero" ? "qm-corbel-pane-hero" : "qm-corbel-pane",
        "grid min-w-0 gap-3 px-5 pb-4 pt-[18px]",
      )}
      initial={reduce ? false : { opacity: 0.92, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: CALM, delay: index * 0.05 }}
      whileHover={reduce ? undefined : { y: -2, transition: { duration: 0.25, ease: CALM } }}
    >
      <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--qm-text-secondary)]">
        <span className="truncate">{label}</span>
        <InfoDot text={infoTip} />
      </h2>

      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <p className="whitespace-nowrap text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--qm-text)] tabular-nums">
            <CorbelCount value={value} format={format} duration={0.95} delay={0.08 + index * 0.04} />
          </p>
          <p className="truncate text-xs text-[var(--qm-text-muted)]">{subtitle}</p>
        </div>
        {visual ? (
          <div className="hidden h-11 w-[84px] shrink-0 items-end justify-end sm:flex" aria-hidden="true">
            {visual}
          </div>
        ) : null}
      </div>

      {footerLabel && onFooterClick ? (
        <button
          type="button"
          onClick={onFooterClick}
          className="inline-flex w-full cursor-pointer items-center justify-between gap-1.5 border-t border-dashed border-[var(--qm-border-strong)] pt-2.5 text-left text-xs font-medium text-[var(--qm-text-secondary)] transition-colors hover:text-[var(--qm-text)]"
        >
          <span>{footerLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
        </button>
      ) : null}
    </motion.article>
  );
}

/** Compact monochrome vertical micro-bars for KPI tiles. */
export function CorbelMiniBars({
  values,
  delay = 0.15,
}: {
  values: number[];
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const safeValues = values.length > 0 ? values.slice(-4) : [0, 0, 0];
  const max = Math.max(1, ...safeValues);

  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {safeValues.map((v, i) => {
        const isLast = i === safeValues.length - 1;
        const targetY = `${fillY(Math.max(v, 0.12 * max), max)}%`;
        return (
          <span
            key={i}
            className="relative w-[11px] overflow-hidden rounded-[4px] bg-[var(--qm-bg-secondary)]"
          >
            <motion.span
              className="absolute inset-0 rounded-[4px]"
              style={{
                background: isLast ? "var(--qm-accent)" : "var(--qm-text-muted)",
                opacity: isLast ? 1 : 0.45,
              }}
              initial={reduce ? false : { y: "100%" }}
              animate={{ y: targetY }}
              transition={{ duration: 0.75, ease: EXPO, delay: delay + i * 0.06 }}
            />
          </span>
        );
      })}
    </span>
  );
}

/** Compact monochrome SVG progress ring with centered animated percentage. */
export function CorbelMiniRing({
  share,
  delay = 0.15,
}: {
  share: number;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0));

  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={4.5}
          stroke="var(--qm-border)"
        />
        <motion.circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={4.5}
          stroke="var(--qm-accent)"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1.05, ease: IN_OUT, delay }}
        />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[10px] font-semibold text-[var(--qm-text)] tabular-nums">
        <CorbelCount
          value={clamped * 100}
          format={(n) => `${Math.round(n)}%`}
          duration={1.05}
          delay={delay}
        />
      </b>
    </span>
  );
}

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104;
  const r2 = i % 5 === 0 ? 113 : 109;
  return {
    x1: 120 + r1 * Math.cos(a),
    y1: 125 - r1 * Math.sin(a),
    x2: 120 + r2 * Math.cos(a),
    y2: 125 - r2 * Math.sin(a),
  };
});

/** Semi-circular 31-tick radial gauge synced to a single motion value. */
export function CorbelGauge({
  score,
  title,
  infoTip,
  headline,
  description,
  actionLabel,
  onAction,
}: {
  score: number;
  title: string;
  infoTip: string;
  headline: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(reduce ? clamped : 0);

  useEffect(() => {
    if (reduce) {
      v.set(clamped);
      return;
    }
    const controls = animate(v, clamped, { duration: 1.25, ease: IN_OUT });
    return () => controls.stop();
  }, [clamped, reduce, v]);

  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(reduce ? Math.round((clamped / 100) * (TICKS - 1)) : -1);

  useMotionValueEvent(v, "change", (x) => {
    const nextLit = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((prev) => (prev === nextLit ? prev : nextLit));
  });

  return (
    <section
      aria-label={title}
      className="qm-corbel-pane-hero flex min-w-0 flex-col p-5"
    >
      <header className="mb-3 flex min-h-7 items-center gap-1.5">
        <h2 className="text-[14px] font-semibold text-[var(--qm-text)]">{title}</h2>
        <InfoDot text={infoTip} />
      </header>

      <div className="relative mx-auto mt-1 w-full max-w-[260px]">
        <svg
          viewBox="0 0 240 136"
          className="block h-auto w-full overflow-visible"
          role="img"
          aria-label={`${title} ${clamped} of 100`}
        >
          <defs>
            <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" style={{ stopColor: "var(--qm-text-muted)" }} />
              <stop offset="1" style={{ stopColor: "var(--qm-accent)" }} />
            </linearGradient>
          </defs>
          <g>
            {TICK_LINES.map((t, i) => (
              <line
                key={i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke="var(--qm-accent)"
                strokeWidth={2}
                strokeLinecap="round"
                style={{
                  opacity: i <= lit ? 0.85 : 0.14,
                  transition: "opacity 220ms ease",
                }}
              />
            ))}
          </g>
          <path
            d={GAUGE_ARC}
            fill="none"
            stroke="var(--qm-border)"
            strokeWidth={15}
            strokeLinecap="round"
          />
          <motion.path
            d={GAUGE_ARC}
            fill="none"
            stroke={`url(#${id}g)`}
            strokeWidth={15}
            strokeLinecap="round"
            style={{ pathLength: len }}
          />
          <motion.circle
            r={9}
            cx={kx}
            cy={ky}
            fill="var(--qm-surface-elevated)"
            stroke="var(--qm-accent)"
            strokeWidth={2.5}
          />
          <motion.circle r={3.5} cx={kx} cy={ky} fill="var(--qm-accent)" />
        </svg>

        <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
          <motion.b className="text-[32px] font-semibold leading-none tracking-[-0.03em] text-[var(--qm-text)] tabular-nums">
            {txt}
          </motion.b>
          <small className="text-xs text-[var(--qm-text-muted)]">of 100</small>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={headline}
          className="mt-4 grid gap-1"
          aria-live="polite"
          initial={reduce ? false : { opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -4, transition: { duration: 0.16 } }}
          transition={{ duration: 0.35, ease: CALM }}
        >
          <h3 className="text-sm font-semibold text-[var(--qm-text)]">{headline}</h3>
          <p className="text-xs leading-relaxed text-[var(--qm-text-secondary)]">
            {description}
          </p>
        </motion.div>
      </AnimatePresence>

      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-auto inline-flex cursor-pointer items-center gap-1.5 self-start pt-4 text-xs font-semibold text-[var(--qm-text)] underline decoration-[var(--qm-border-strong)] underline-offset-[3px] transition-colors hover:decoration-[var(--qm-accent)]"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </section>
  );
}

export interface CorbelBarItem {
  id: string;
  label: string;
  value: number;
  detail: string;
}

/** Hatched-capsule bar chart with gliding monochrome lens and floating tooltip. */
export function CorbelBarChart({
  title,
  infoTip,
  subtitle,
  items,
  emptyText = "No data yet.",
  onSelectItem,
}: {
  title: string;
  infoTip: string;
  subtitle: string;
  items: CorbelBarItem[];
  emptyText?: string;
  onSelectItem?: (id: string) => void;
}) {
  const visible = items.slice(0, 10);
  const [pinned, setPinned] = useState(0);
  const [shown, setShown] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [plotRef, plot] = useElementSize<HTMLDivElement>();
  const btnsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();

  useEffect(() => {
    const maxIdx = Math.max(0, visible.length - 1);
    if (pinned > maxIdx) setPinned(0);
    if (shown > maxIdx) setShown(0);
  }, [visible.length, pinned, shown]);

  const safeIdx = Math.min(shown, Math.max(0, visible.length - 1));
  const activeItem = visible[safeIdx];
  const rawMax = Math.max(0, ...visible.map((item) => item.value));
  const max = Math.max(1, rawMax);
  const H = plot.h || 176;
  const barTop = (H * fillY(activeItem?.value ?? 0, max)) / 100;
  const tipY = Math.max(-8, barTop - 64);
  const colWidthPct = visible.length > 0 ? 100 / visible.length : 100;

  const onKeyDown = (index: number) => (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const count = visible.length;
    if (count === 0) return;
    let next = -1;
    if (event.key === "ArrowRight") next = (index + 1) % count;
    else if (event.key === "ArrowLeft") next = (index - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next < 0) return;
    event.preventDefault();
    setPinned(next);
    setShown(next);
    btnsRef.current[next]?.focus();
  };

  return (
    <section aria-label={title} className="qm-corbel-pane flex min-w-0 flex-col p-5">
      <header className="mb-3 flex min-h-7 flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--qm-text)]">
          <span>{title}</span>
          <InfoDot text={infoTip} />
        </h2>
        <span className="text-xs text-[var(--qm-text-muted)] tabular-nums">{subtitle}</span>
      </header>

      {visible.length === 0 ? (
        <div className="grid flex-1 place-items-center py-12 text-center text-xs text-[var(--qm-text-muted)]">
          {emptyText}
        </div>
      ) : (
        <div className="relative mt-auto pb-6 pt-3">
          <div ref={plotRef} className="relative h-[176px]">
            {/* Horizontal dashed guide lines */}
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="relative h-0 border-t border-dashed border-[var(--qm-border)]" />
              ))}
            </div>

            <div
              role="group"
              aria-label={`${title}. Use arrow keys to inspect items.`}
              className="absolute inset-0 grid"
              style={{
                gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))`,
              }}
              onPointerEnter={() => setHovered(true)}
              onPointerLeave={() => {
                setHovered(false);
                setShown(pinned);
              }}
            >
              {/* Gliding solid monochrome highlight lens */}
              {activeItem ? (
                <motion.div
                  className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
                  style={{ width: `${colWidthPct}%` }}
                  initial={false}
                  animate={{ x: `${safeIdx * 100}%`, opacity: rawMax > 0 ? 1 : 0.45 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.45, ease: EXPO }}
                  aria-hidden="true"
                >
                  <span className="relative h-full w-[min(30px,62%)] overflow-hidden rounded-full">
                    <motion.span
                      className="absolute inset-0 rounded-full bg-[var(--qm-accent)]"
                      initial={false}
                      animate={{ y: `${fillY(activeItem.value, max)}%` }}
                      transition={reduce ? { duration: 0 } : { duration: 0.5, ease: EXPO }}
                    >
                      <span className="absolute left-1/2 top-[6px] -ml-[4px] h-2 w-2 rounded-full bg-[var(--qm-accent-fg)] opacity-80" />
                    </motion.span>
                  </span>
                </motion.div>
              ) : null}

              {visible.map((item, idx) => {
                const barY = fillY(item.value, max);
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      btnsRef.current[idx] = el;
                    }}
                    type="button"
                    tabIndex={idx === pinned ? 0 : -1}
                    aria-label={`${item.label}: ${item.value} — ${item.detail}`}
                    onPointerEnter={() => {
                      setShown(idx);
                      setHovered(true);
                    }}
                    onFocus={() => {
                      setShown(idx);
                      setHovered(true);
                    }}
                    onBlur={() => {
                      setHovered(false);
                      setShown(pinned);
                    }}
                    onKeyDown={onKeyDown(idx)}
                    onClick={() => {
                      setPinned(idx);
                      setShown(idx);
                      onSelectItem?.(item.id);
                    }}
                    className="group relative flex h-full cursor-pointer justify-center rounded-lg focus-visible:outline-offset-[-2px]"
                  >
                    <span className="relative h-full w-[min(30px,62%)] overflow-hidden rounded-full">
                      <motion.span
                        className="qm-corbel-hatch absolute inset-0 rounded-full"
                        initial={reduce ? false : { y: "100%" }}
                        animate={{ y: `${barY}%` }}
                        transition={{
                          duration: 0.75,
                          ease: EXPO,
                          delay: 0.08 + idx * 0.04,
                        }}
                      />
                    </span>
                    <span
                      className={cn(
                        "absolute -bottom-6 max-w-[92%] truncate text-[11px] transition-colors",
                        idx === safeIdx
                          ? "font-semibold text-[var(--qm-text)]"
                          : "text-[var(--qm-text-muted)]",
                      )}
                      title={item.label}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}

              {/* Floating contrast tooltip */}
              {activeItem && (hovered || visible.length <= 4) ? (
                <motion.div
                  className="pointer-events-none absolute left-0 top-0 z-[3]"
                  style={{ width: `${colWidthPct}%` }}
                  initial={false}
                  animate={{ x: `${safeIdx * 100}%`, y: tipY }}
                  transition={reduce ? { duration: 0 } : { duration: 0.4, ease: EXPO }}
                  aria-hidden="true"
                >
                  <motion.div
                    className="absolute left-1/2 top-0 min-w-[136px] max-w-[200px] rounded-xl bg-[var(--qm-accent)] px-3 py-2 text-[11px] text-[var(--qm-accent-fg)] shadow-[var(--qm-shadow-md)]"
                    initial={false}
                    animate={{
                      x: `-${
                        visible.length === 1
                          ? 50
                          : 12 + (safeIdx / (visible.length - 1)) * 76
                      }%`,
                    }}
                    transition={reduce ? { duration: 0 } : { duration: 0.4, ease: EXPO }}
                  >
                    <p className="truncate font-semibold">{activeItem.label}</p>
                    <p className="mt-0.5 tabular-nums opacity-85">
                      {activeItem.value} {activeItem.value === 1 ? "connection" : "connections"}
                    </p>
                    <p className="truncate opacity-70">{activeItem.detail}</p>
                  </motion.div>
                </motion.div>
              ) : null}
            </div>
          </div>
          {activeItem ? (
            <p className="sr-only" aria-live="polite">
              {activeItem.label}: {activeItem.value} connections. {activeItem.detail}.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

export interface CorbelDonutPart {
  id: string;
  label: string;
  value: number;
  shade: string;
}

const DONUT_GAP = 1.4;

/** Interactive monochrome SVG donut chart with focus/hover/click highlighting. */
export function CorbelDonut({
  title,
  infoTip,
  totalLabel,
  parts,
  emptyText = "No data yet.",
  headerControl,
}: {
  title: string;
  infoTip: string;
  totalLabel: string;
  parts: CorbelDonutPart[];
  emptyText?: string;
  headerControl?: ReactNode;
}) {
  const [focusIdx, setFocusIdx] = useState(-1);
  const reduce = useReducedMotion();

  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const nonZeroCount = parts.filter((p) => p.value > 0).length;
  const gap = nonZeroCount > 1 ? DONUT_GAP : 0;

  let acc = 0;
  const segments = parts.map((p) => {
    const len = total > 0 ? (p.value / total) * 100 : 0;
    const seg = { start: acc, len };
    acc += len;
    return seg;
  });

  const largestIdx = parts.reduce(
    (best, p, i) => (p.value > (parts[best]?.value ?? 0) ? i : best),
    0,
  );
  const activeIdx = focusIdx >= 0 && focusIdx < parts.length ? focusIdx : largestIdx;
  const activePart = parts[activeIdx];
  const activePct = total > 0 && activePart ? (activePart.value / total) * 100 : 0;

  return (
    <section aria-label={title} className="qm-corbel-pane flex min-w-0 flex-col p-5">
      <header className="mb-3 flex min-h-7 flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--qm-text)]">
          <span>{title}</span>
          <InfoDot text={infoTip} />
        </h2>
        {headerControl ? <div className="shrink-0">{headerControl}</div> : null}
      </header>

      {total === 0 ? (
        <div className="grid flex-1 place-items-center py-12 text-center text-xs text-[var(--qm-text-muted)]">
          {emptyText}
        </div>
      ) : (
        <div className="my-auto grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_144px]">
          <div className="min-w-0">
            <p className="text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--qm-text)] tabular-nums">
              <CorbelCount value={total} duration={0.9} />
            </p>
            <p className="mt-1 text-xs text-[var(--qm-text-muted)]">{totalLabel}</p>

            <ul className="m-0 mt-3 grid list-none gap-0.5 p-0">
              {parts.map((part, idx) => {
                const isDimmed = focusIdx >= 0 && focusIdx !== idx;
                return (
                  <li key={part.id}>
                    <button
                      type="button"
                      aria-pressed={focusIdx === idx}
                      aria-label={`${part.label}: ${part.value} (${Math.round(
                        (part.value / total) * 100,
                      )}%)`}
                      onPointerEnter={() => setFocusIdx(idx)}
                      onPointerLeave={() => setFocusIdx(-1)}
                      onFocus={() => setFocusIdx(idx)}
                      onBlur={() => setFocusIdx(-1)}
                      onClick={() => setFocusIdx((prev) => (prev === idx ? -1 : idx))}
                      className={cn(
                        "-ml-2 flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-all duration-200 hover:bg-[var(--qm-accent-soft)]",
                        isDimmed && "opacity-40",
                      )}
                    >
                      <i
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                        style={{ background: part.shade }}
                      />
                      <span className="flex-1 truncate text-xs text-[var(--qm-text-secondary)]">
                        {part.label}
                      </span>
                      <b className="text-xs font-semibold text-[var(--qm-text)] tabular-nums">
                        <CorbelCount value={part.value} duration={0.8} />
                      </b>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="relative aspect-square w-[144px] justify-self-center">
            <svg
              viewBox="0 0 160 160"
              className="block h-full w-full overflow-visible"
              role="img"
              aria-label={`${title} breakdown`}
            >
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--qm-border)"
                strokeWidth={20}
              />
              {segments.map((seg, idx) => {
                const part = parts[idx];
                if (!part || seg.len <= 0) return null;
                const arcLen = Math.max(0, seg.len - gap) / 100;
                const rotateDeg = -90 + (seg.start + gap / 2) * 3.6;
                return (
                  <motion.circle
                    key={part.id}
                    cx="80"
                    cy="80"
                    r="62"
                    fill="none"
                    strokeWidth={20}
                    stroke={part.shade}
                    className="cursor-pointer"
                    onPointerEnter={() => setFocusIdx(idx)}
                    onPointerLeave={() => setFocusIdx(-1)}
                    initial={reduce ? false : { pathLength: 0, rotate: -90 }}
                    animate={{
                      pathLength: arcLen,
                      rotate: rotateDeg,
                      opacity: focusIdx < 0 || focusIdx === idx ? 1 : 0.3,
                      scale: focusIdx === idx ? 1.05 : 1,
                    }}
                    transition={
                      reduce
                        ? { duration: 0 }
                        : {
                            pathLength: { duration: 0.9, ease: IN_OUT, delay: idx * 0.1 },
                            rotate: { duration: 0.9, ease: IN_OUT, delay: idx * 0.1 },
                            default: { duration: 0.3, ease: CALM },
                          }
                    }
                    style={{ originX: "50%", originY: "50%" }}
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <b className="text-[22px] font-semibold leading-[1.1] tracking-[-0.03em] text-[var(--qm-text)] tabular-nums">
                <CorbelCount
                  value={activePct}
                  format={(n) => `${Math.round(n)}%`}
                  duration={0.5}
                />
              </b>
              <small className="max-w-[78px] truncate text-[11px] text-[var(--qm-text-muted)]">
                {activePart?.label}
              </small>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
