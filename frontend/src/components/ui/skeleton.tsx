import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

/**
 * Shimmering placeholder block that mimics content layout while data arrives.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("qm-skeleton rounded-md", className)}
      {...props}
    />
  );
}

/**
 * Layout-matching skeleton grid for workspace cards.
 */
export function WorkspacesSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading workspaces"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <span className="sr-only">Loading workspaces...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between rounded-[20px] border border-[var(--qm-border)] bg-[var(--qm-surface)] p-5"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-5 w-24 rounded-md" />
            </div>
            <Skeleton className="mt-4 h-3 w-48" />
            <Skeleton className="mt-2 h-3.5 w-28" />
          </div>
          <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--qm-border)] pt-3">
            <Skeleton className="h-8 w-24 rounded-lg" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-14 rounded-lg" />
              <Skeleton className="h-8 w-14 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Full-page shell skeleton for route transitions and session verification.
 */
export function PageShellSkeleton({ label = "Loading page..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="min-h-screen bg-[var(--qm-bg)] text-[var(--qm-text)]"
    >
      <span className="sr-only">{label}</span>
      <div className="border-b border-[var(--qm-border)] bg-[var(--qm-surface)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Skeleton className="h-7 w-36 rounded-md" />
            <Skeleton className="hidden h-5 w-24 rounded-md sm:block" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="hidden h-4 w-32 sm:block" />
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Skeleton className="h-7 w-40" />
            <Skeleton className="mt-2 h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
        <WorkspacesSkeleton count={3} />
      </div>
    </div>
  );
}
