import { useState, type FormEvent } from "react";
import { Code2, Pencil, Plus, Terminal, Trash2 } from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { isMacPlatform } from "../components/app/CommandPalette";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import {
  formatKeyboardEventShortcut,
  useMacros,
  type MacroTarget,
  type UserMacro,
} from "../hooks/useMacros";

export function MacrosPage() {
  const { macros, addMacro, updateMacro, deleteMacro } = useMacros();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [target, setTarget] = useState<MacroTarget>("prompt");
  const [content, setContent] = useState("");
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modKey = isMacPlatform() ? "Cmd" : "Ctrl";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Macro name is required.");
      return;
    }
    if (!content.trim()) {
      setError("Macro template content is required.");
      return;
    }
    if (editingId) {
      updateMacro(editingId, { name, shortcut, target, content });
    } else {
      addMacro({ name, shortcut, target, content });
    }
    setFormOpen(false);
    setEditingId(null);
    setName("");
    setShortcut("");
    setContent("");
    setRecording(false);
  };

  return (
    <EnterpriseShell
      breadcrumb="Macros"
      headerAction={
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setEditingId(null);
            setName("");
            setShortcut("");
            setTarget("prompt");
            setContent("");
            setError(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Macro
        </Button>
      }
    >
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Macros
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Create reusable prompt and SQL templates triggered from{" "}
          <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1.5 py-0.5 font-mono text-xs text-[var(--qm-text)]">
            {modKey}+K
          </kbd>{" "}
          or custom keyboard shortcuts inside Query Studio.
        </p>
      </div>

      {formOpen ? (
        <Card className="mb-6 p-5">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] px-3 py-2 text-xs text-[var(--qm-error)]"
              >
                {error}
              </p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Macro name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Top 25 recent rows"
                  className="qm-input px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Shortcut (optional)
                </label>
                <input
                  type="text"
                  readOnly={recording}
                  value={recording ? "Press keys (e.g. Alt+1)..." : shortcut}
                  onFocus={() => setRecording(true)}
                  onBlur={() => setRecording(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setRecording(false);
                      e.currentTarget.blur();
                      return;
                    }
                    if (e.key === "Backspace" || e.key === "Delete") {
                      e.preventDefault();
                      setShortcut("");
                      return;
                    }
                    const combo = formatKeyboardEventShortcut(e.nativeEvent);
                    if (combo) {
                      e.preventDefault();
                      setShortcut(combo);
                      setRecording(false);
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="Click & press e.g. Alt+1"
                  className="qm-input px-3 py-1.5 font-mono text-xs"
                />
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]">
                Insert target
              </span>
              <div className="inline-grid grid-cols-2 gap-1 rounded-full border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-1">
                {(
                  [
                    { value: "prompt", label: "Prompt Composer" },
                    { value: "sql", label: "New SQL Tab" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTarget(opt.value)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      target === opt.value
                        ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-sm"
                        : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                {target === "sql" ? "SQL template" : "Prompt template"}
              </label>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="qm-input p-3 font-mono text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                {editingId ? "Save Macro" : "Create Macro"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="p-5">
        {macros.length === 0 ? (
          <div className="py-10 text-center">
            <Terminal className="mx-auto mb-2.5 h-6 w-6 text-[var(--qm-text-muted)]" />
            <p className="text-sm font-medium text-[var(--qm-text)]">No custom macros yet</p>
            <p className="mt-1 text-xs text-[var(--qm-text-secondary)]">
              Add reusable prompts or SQL snippets to trigger them in one keystroke inside Query Studio.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--qm-border)]">
            {macros.map((macro: UserMacro) => (
              <div
                key={macro.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {macro.target === "sql" ? (
                      <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--qm-accent)]" />
                    ) : (
                      <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--qm-accent)]" />
                    )}
                    <span className="truncate text-sm font-medium text-[var(--qm-text)]">
                      {macro.name}
                    </span>
                    <Badge variant="default">
                      {macro.target === "sql" ? "SQL Tab" : "Prompt"}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-[var(--qm-text-muted)]">
                    {macro.content}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {macro.shortcut ? (
                    <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-2 py-0.5 font-mono text-xs text-[var(--qm-text)]">
                      {macro.shortcut}
                    </kbd>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingId(macro.id);
                      setName(macro.name);
                      setShortcut(macro.shortcut);
                      setTarget(macro.target);
                      setContent(macro.content);
                      setError(null);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMacro(macro.id)}
                    className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </EnterpriseShell>
  );
}
