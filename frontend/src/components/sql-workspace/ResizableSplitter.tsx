import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../../lib/utils";

export interface ResizableSplitterProps {
  orientation: "vertical" | "horizontal";
  ariaLabel: string;
  onDelta: (deltaPx: number) => void;
  onReset?: () => void;
  onDragStateChange?: (dragging: boolean) => void;
  className?: string;
}

/**
 * Accessible pointer-drag splitter for resizing docked IDE panes.
 * Double-click resets to default ratio; Arrow keys nudge the split smoothly.
 */
export function ResizableSplitter({
  orientation,
  ariaLabel,
  onDelta,
  onReset,
  onDragStateChange,
  className,
}: ResizableSplitterProps) {
  const isVertical = orientation === "vertical";
  const lastPosRef = useRef<number | null>(null);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      lastPosRef.current = isVertical ? e.clientX : e.clientY;
      onDragStateChange?.(true);
    },
    [isVertical, onDragStateChange],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (lastPosRef.current === null) return;
      const current = isVertical ? e.clientX : e.clientY;
      const delta = current - lastPosRef.current;
      if (delta !== 0) {
        lastPosRef.current = current;
        onDelta(delta);
      }
    },
    [isVertical, onDelta],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      lastPosRef.current = null;
      onDragStateChange?.(false);
    },
    [onDragStateChange],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 40 : 16;
      if (isVertical && e.key === "ArrowLeft") {
        e.preventDefault();
        onDelta(-step);
      } else if (isVertical && e.key === "ArrowRight") {
        e.preventDefault();
        onDelta(step);
      } else if (!isVertical && e.key === "ArrowUp") {
        e.preventDefault();
        onDelta(-step);
      } else if (!isVertical && e.key === "ArrowDown") {
        e.preventDefault();
        onDelta(step);
      } else if (e.key === "Home" && onReset) {
        e.preventDefault();
        onReset();
      }
    },
    [isVertical, onDelta, onReset],
  );

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={isVertical ? "vertical" : "horizontal"}
      aria-label={ariaLabel}
      title="Drag to resize · Double-click to reset"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={onReset}
      onKeyDown={handleKeyDown}
      className={cn(
        "group relative shrink-0 select-none touch-none bg-[var(--qm-border)] transition-colors hover:bg-[var(--qm-accent)] focus-visible:bg-[var(--qm-accent)] focus-visible:outline-none",
        isVertical ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 flex items-center justify-center",
          isVertical ? "-inset-x-1" : "-inset-y-1",
        )}
      />
    </div>
  );
}
