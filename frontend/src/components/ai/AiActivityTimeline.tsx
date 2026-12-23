import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Loader2,
  OctagonX,
  XCircle,
} from "lucide-react";
import { cn } from "../../lib/utils";
import type { ActivityEvent, ActivityEventStatus } from "../../types/api";

function formatDuration(ms: number | null | undefined): string | null {
  if (ms === null || ms === undefined || ms < 0) return null;
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function StatusIcon({ status }: { status: ActivityEventStatus }) {
  switch (status) {
    case "COMPLETED":
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--qm-success)]" aria-hidden="true" />;
    case "RUNNING":
      return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--qm-accent)]" aria-hidden="true" />;
    case "FAILED":
      return <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--qm-error)]" aria-hidden="true" />;
    case "CANCELLED":
      return <OctagonX className="h-3.5 w-3.5 shrink-0 text-[var(--qm-text-muted)]" aria-hidden="true" />;
    default:
      return <Circle className="h-3 w-3 shrink-0 text-[var(--qm-text-muted)]" aria-hidden="true" />;
  }
}

export interface AiActivityTimelineProps {
  events: ActivityEvent[];
  isActive?: boolean;
  defaultExpanded?: boolean;
  className?: string;
}

/**
 * Reusable, theme-aware collapsible timeline displaying genuine backend AI execution
 * stages, timestamps, statuses, and measured durations.
 */
export function AiActivityTimeline({
  events,
  isActive = false,
  defaultExpanded,
  className,
}: AiActivityTimelineProps) {
  const prefersReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState<boolean>(defaultExpanded ?? isActive);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (defaultExpanded !== undefined) {
      setExpanded(defaultExpanded);
    } else if (isActive) {
      setExpanded(true);
    }
  }, [isActive, defaultExpanded]);

  useEffect(() => {
    if (!isActive) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [isActive]);

  const summary = useMemo(() => {
    if (events.length === 0) return null;
    const running = [...events].reverse().find((e) => e.status === "RUNNING");
    const failed = events.find((e) => e.status === "FAILED");
    const cancelled = events.find((e) => e.status === "CANCELLED");
    const completedCount = events.filter((e) => e.status === "COMPLETED").length;

    const firstMs = new Date(events[0].timestamp).getTime();
    const lastMs = new Date(events[events.length - 1].timestamp).getTime();
    const totalDurationMs =
      !Number.isNaN(firstMs) && !Number.isNaN(lastMs)
        ? Math.max(0, (isActive ? nowMs : lastMs) - firstMs)
        : null;

    let status: ActivityEventStatus = "COMPLETED";
    let headline = `Completed ${completedCount} step${completedCount === 1 ? "" : "s"}`;
    if (running) {
      status = "RUNNING";
      headline = running.label;
    } else if (cancelled) {
      status = "CANCELLED";
      headline = "Generation cancelled";
    } else if (failed) {
      status = "FAILED";
      headline = failed.label;
    }

    return { status, headline, totalDurationMs, completedCount };
  }, [events, isActive, nowMs]);

  if (!summary || events.length === 0) {
    return null;
  }

  const totalFormatted = formatDuration(summary.totalDurationMs);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)]",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2.5 px-3 py-2 text-left text-xs transition-colors hover:bg-[var(--qm-bg-secondary)]/70 cursor-pointer"
      >
        <span className="flex min-w-0 items-center gap-2">
          <StatusIcon status={summary.status} />
          <span className="truncate font-medium text-[var(--qm-text)]">
            {summary.headline}
          </span>
          {summary.status === "RUNNING" ? (
            <span className="hidden text-[11px] text-[var(--qm-text-muted)] sm:inline">
              Live activity
            </span>
          ) : null}
        </span>

        <span className="flex shrink-0 items-center gap-2 text-[11px] text-[var(--qm-text-muted)]">
          {totalFormatted ? (
            <span className="font-mono tabular-nums">{totalFormatted}</span>
          ) : null}
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            key="timeline-body"
            initial={prefersReducedMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden border-t border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]/40"
          >
            <ol className="divide-y divide-[var(--qm-border)]/50 px-3 py-1.5" aria-label="AI execution timeline">
              {events.map((event) => {
                const dur = formatDuration(event.durationMs);
                const timeLabel = formatTime(event.timestamp);
                return (
                  <li
                    key={event.id}
                    className="flex items-start justify-between gap-3 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="mt-0.5">
                        <StatusIcon status={event.status} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "font-medium leading-tight",
                            event.status === "FAILED"
                              ? "text-[var(--qm-error)]"
                              : event.status === "PENDING" || event.status === "CANCELLED"
                                ? "text-[var(--qm-text-secondary)]"
                                : "text-[var(--qm-text)]",
                          )}
                        >
                          {event.label}
                        </p>
                        {event.message ? (
                          <p className="mt-0.5 truncate text-[11px] text-[var(--qm-text-muted)]" title={event.message}>
                            {event.message}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 pt-0.5 font-mono text-[11px] tabular-nums text-[var(--qm-text-muted)]">
                      {dur ? <span>{dur}</span> : null}
                      {timeLabel ? <span className="hidden sm:inline">{timeLabel}</span> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
