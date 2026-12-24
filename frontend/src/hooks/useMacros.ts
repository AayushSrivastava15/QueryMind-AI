import { useCallback, useEffect, useState } from "react";

export type MacroTarget = "prompt" | "sql";

export interface UserMacro {
  id: string;
  name: string;
  /** Normalized combo string such as "Alt+1", "Alt+Shift+S", "Ctrl+Shift+M" */
  shortcut: string;
  target: MacroTarget;
  content: string;
  createdAt: string;
}

const STORAGE_KEY = "qm.user.macros.v1";
const SYNC_EVENT = "qm-macros-updated";

function readMacrosFromStorage(): UserMacro[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is UserMacro =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as UserMacro).id === "string" &&
        typeof (item as UserMacro).name === "string" &&
        typeof (item as UserMacro).content === "string",
    );
  } catch {
    return [];
  }
}

function writeMacrosToStorage(macros: UserMacro[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(macros));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeShortcut(raw: string): string {
  const parts = raw
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return "";

  const mods: string[] = [];
  let key = "";
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "ctrl" || lower === "control" || lower === "cmd" || lower === "meta") {
      if (!mods.includes("Ctrl")) mods.push("Ctrl");
    } else if (lower === "alt" || lower === "option") {
      if (!mods.includes("Alt")) mods.push("Alt");
    } else if (lower === "shift") {
      if (!mods.includes("Shift")) mods.push("Shift");
    } else {
      key = part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
    }
  }
  if (!key) return "";
  return [...mods, key].join("+");
}

export function formatKeyboardEventShortcut(event: KeyboardEvent): string | null {
  const rawKey = event.key;
  if (["Control", "Shift", "Alt", "Meta"].includes(rawKey)) {
    return null;
  }
  const mods: string[] = [];
  if (event.ctrlKey || event.metaKey) mods.push("Ctrl");
  if (event.altKey) mods.push("Alt");
  if (event.shiftKey) mods.push("Shift");

  // Require at least one modifier for custom macro shortcuts so normal typing is never hijacked
  if (mods.length === 0) {
    return null;
  }

  let keyLabel = rawKey;
  if (rawKey === " ") keyLabel = "Space";
  else if (rawKey.length === 1) keyLabel = rawKey.toUpperCase();
  else keyLabel = rawKey[0].toUpperCase() + rawKey.slice(1);

  return [...mods, keyLabel].join("+");
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string): boolean {
  const normalized = normalizeShortcut(shortcut);
  if (!normalized) return false;
  const pressed = formatKeyboardEventShortcut(event);
  if (!pressed) return false;
  return pressed.toLowerCase() === normalized.toLowerCase();
}

export function useMacros() {
  const [macros, setMacros] = useState<UserMacro[]>(() => readMacrosFromStorage());

  useEffect(() => {
    const sync = () => setMacros(readMacrosFromStorage());
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const addMacro = useCallback(
    (input: { name: string; shortcut: string; target: MacroTarget; content: string }) => {
      const next: UserMacro = {
        id:
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `macro-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: input.name.trim(),
        shortcut: normalizeShortcut(input.shortcut),
        target: input.target,
        content: input.content,
        createdAt: new Date().toISOString(),
      };
      const updated = [...readMacrosFromStorage(), next];
      setMacros(updated);
      writeMacrosToStorage(updated);
      return next;
    },
    [],
  );

  const updateMacro = useCallback(
    (
      id: string,
      patch: Partial<Pick<UserMacro, "name" | "shortcut" | "target" | "content">>,
    ) => {
      const updated = readMacrosFromStorage().map((m) =>
        m.id === id
          ? {
              ...m,
              ...patch,
              name: patch.name !== undefined ? patch.name.trim() : m.name,
              shortcut:
                patch.shortcut !== undefined ? normalizeShortcut(patch.shortcut) : m.shortcut,
            }
          : m,
      );
      setMacros(updated);
      writeMacrosToStorage(updated);
    },
    [],
  );

  const deleteMacro = useCallback((id: string) => {
    const updated = readMacrosFromStorage().filter((m) => m.id !== id);
    setMacros(updated);
    writeMacrosToStorage(updated);
  }, []);

  return { macros, addMacro, updateMacro, deleteMacro };
}
