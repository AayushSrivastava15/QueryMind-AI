import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Download, Loader2, RotateCw } from "lucide-react";
import { getDesktopBridge } from "../../config/env";
import type { DesktopUpdateState } from "../../types/desktop";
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
  const [updateState, setUpdateState] = useState<DesktopUpdateState | null>(null);
  const [showTransientStatus, setShowTransientStatus] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!bridge) return;
    let active = true;
    void bridge.getUpdateState?.().then((initial) => {
      if (active && initial) setUpdateState(initial);
    });
    const unsub = bridge.onUpdateStatus?.((next) => {
      setUpdateState(next);
      if (!next.silent && (next.state === "up-to-date" || next.state === "error")) {
        setShowTransientStatus(true);
      } else {
        setShowTransientStatus(false);
      }
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, [bridge]);

  useEffect(() => {
    if (!showTransientStatus) return;
    const timer = window.setTimeout(() => setShowTransientStatus(false), 4000);
    return () => window.clearTimeout(timer);
  }, [showTransientStatus]);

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
                    navigate("/settings?tab=shortcuts");
                  }}
                >
                  Keyboard Shortcuts
                </button>
                <div className="my-1 h-px bg-[var(--qm-border)]" />
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setOpenMenu(null);
                    void bridge.checkForUpdates?.();
                  }}
                >
                  <span>Check for Updates…</span>
                  {updateState?.currentVersion ? (
                    <span className="text-[10px] text-[var(--qm-text-muted)]">
                      v{updateState.currentVersion}
                    </span>
                  ) : null}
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

      {/* Right update pill & spacer ensuring flex children never enter native caption overlay */}
      <div className="qm-no-drag flex items-center gap-1.5 pr-1">
        {updateState?.state === "available" ? (
          <button
            type="button"
            onClick={() => void bridge.downloadUpdate?.()}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full bg-[var(--qm-accent)] px-2.5 text-[11px] font-medium text-[var(--qm-accent-fg,white)] transition-opacity hover:opacity-90"
            title={
              updateState.mode === "native"
                ? "Download update inside QueryMind AI"
                : "Download latest installer from GitHub Releases"
            }
          >
            <Download className="h-3 w-3 shrink-0" />
            <span>Update{updateState.version ? ` v${updateState.version}` : ""}</span>
          </button>
        ) : null}
        {updateState?.state === "downloading" ? (
          <span className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--qm-border)] bg-[var(--qm-surface)] px-2.5 text-[11px] font-medium text-[var(--qm-text)]">
            <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
            <span>Updating {updateState.percent}%</span>
          </span>
        ) : null}
        {updateState?.state === "downloaded" ? (
          <button
            type="button"
            disabled={installingUpdate}
            onClick={async () => {
              setInstallingUpdate(true);
              const res = await bridge.quitAndInstall?.();
              if (!res?.ok) {
                setInstallingUpdate(false);
              }
            }}
            title={
              updateState.version
                ? `Install v${updateState.version} silently and relaunch QueryMind AI`
                : "Install update silently and relaunch QueryMind AI"
            }
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full bg-[var(--qm-success)] px-2.5 text-[11px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-75"
          >
            {installingUpdate ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
            ) : (
              <RotateCw className="h-3 w-3 shrink-0" />
            )}
            <span>
              {installingUpdate
                ? "Installing…"
                : `Restart to Update${updateState.version ? ` v${updateState.version}` : ""}`}
            </span>
          </button>
        ) : null}
        {showTransientStatus && updateState?.state === "up-to-date" ? (
          <span className="inline-flex h-6 items-center rounded-full border border-[var(--qm-border)] bg-[var(--qm-surface)] px-2.5 text-[11px] text-[var(--qm-text-secondary)]">
            Up to date
          </span>
        ) : null}
        {showTransientStatus && updateState?.state === "error" ? (
          <span
            title={updateState.message ?? undefined}
            className="inline-flex h-6 max-w-[160px] items-center truncate rounded-full border border-[var(--qm-error)]/40 bg-[var(--qm-error-soft)] px-2.5 text-[11px] text-[var(--qm-error)]"
          >
            Update failed
          </span>
        ) : null}
        <div aria-hidden="true" className="w-1 shrink-0" />
      </div>
    </div>
  );
}
