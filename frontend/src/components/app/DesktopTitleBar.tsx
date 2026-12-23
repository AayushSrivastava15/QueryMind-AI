import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getDesktopBridge } from "../../config/env";
import { useTheme } from "../theme/ThemeProvider";

type MenuId = "file" | "view" | "help" | null;

/**
 * Integrated Electron desktop titlebar matching the active Light Grey / Dark theme.
 * Renders nothing on web browsers.
 */
export function DesktopTitleBar() {
  const bridge = getDesktopBridge();
  const navigate = useNavigate();
  const { resolvedTheme, setPreference } = useTheme();
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const prefersReducedMotion = useReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bridge?.setTitleBarTheme?.(resolvedTheme);
  }, [bridge, resolvedTheme]);

  useEffect(() => {
    if (!openMenu) return;
    const onMouseDown = (event: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  if (!bridge) {
    return null;
  }

  const menuItemClass =
    "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--qm-text)] transition-colors hover:bg-[var(--qm-accent-soft)] cursor-pointer";

  return (
    <div
      ref={barRef}
      className="qm-drag relative z-50 flex h-9 w-full shrink-0 select-none items-center justify-between border-b border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] pl-2.5 pr-[144px] text-xs text-[var(--qm-text-secondary)]"
    >
      <div className="qm-no-drag flex items-center gap-1">
        <div className="flex items-center gap-0.5 pr-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            title="Back"
            className="rounded p-1 hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate(1)}
            aria-label="Go forward"
            title="Forward"
            className="rounded p-1 hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* File Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "file" ? null : "file")}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer ${
              openMenu === "file" ? "bg-[var(--qm-accent-soft)] text-[var(--qm-text)]" : ""
            }`}
          >
            File
          </button>
          <AnimatePresence>
            {openMenu === "file" ? (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 3, scale: 0.98 }}
                transition={{ duration: 0.13, ease: "easeOut" }}
                className="absolute left-0 top-full mt-1 w-44 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1 shadow-[var(--qm-shadow-lg)]"
              >
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setOpenMenu(null);
                    navigate("/workspaces");
                  }}
                >
                  Workspaces
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setOpenMenu(null);
                    navigate("/settings");
                  }}
                >
                  Settings
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* View Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "view" ? null : "view")}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer ${
              openMenu === "view" ? "bg-[var(--qm-accent-soft)] text-[var(--qm-text)]" : ""
            }`}
          >
            View
          </button>
          <AnimatePresence>
            {openMenu === "view" ? (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 3, scale: 0.98 }}
                transition={{ duration: 0.13, ease: "easeOut" }}
                className="absolute left-0 top-full mt-1 w-44 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1 shadow-[var(--qm-shadow-lg)]"
              >
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setPreference("light");
                    setOpenMenu(null);
                  }}
                >
                  Light Grey Theme
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setPreference("dark");
                    setOpenMenu(null);
                  }}
                >
                  Dark Theme
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setPreference("system");
                    setOpenMenu(null);
                  }}
                >
                  Follow System Theme
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Help Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "help" ? null : "help")}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer ${
              openMenu === "help" ? "bg-[var(--qm-accent-soft)] text-[var(--qm-text)]" : ""
            }`}
          >
            Help
          </button>
          <AnimatePresence>
            {openMenu === "help" ? (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 3, scale: 0.98 }}
                transition={{ duration: 0.13, ease: "easeOut" }}
                className="absolute left-0 top-full mt-1 w-44 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] p-1 shadow-[var(--qm-shadow-lg)]"
              >
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setOpenMenu(null);
                    navigate("/status");
                  }}
                >
                  System Status
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setOpenMenu(null);
                    navigate("/settings?tab=shortcuts");
                  }}
                >
                  Keyboard Shortcuts
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      {/* Centered window title — never collides with left menus or right Windows caption buttons */}
      <div className="pointer-events-none absolute inset-x-48 hidden items-center justify-center sm:flex">
        <span className="truncate text-[11.5px] font-medium tracking-tight text-[var(--qm-text-muted)]">
          QueryMind AI
        </span>
      </div>

      {/* Right spacer ensuring flex children never enter the native Minimize/Maximize/Close overlay */}
      <div aria-hidden="true" className="w-2 shrink-0" />
    </div>
  );
}
