import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Database,
  Edit3,
  FolderKanban,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  Search,
  Server,
  Trash2,
} from "lucide-react";
import { CommandPalette, isMacPlatform } from "../components/app/CommandPalette";
import { UserProfileMenu } from "../components/app/UserProfileMenu";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
import { ThemeSegmentedControl } from "../components/theme/ThemeToggle";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { WorkspacesSkeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import { ApiClientError } from "../services/apiClient";
import {
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
  updateWorkspace,
} from "../services/workspaceApi";
import type { AiModePreference, WorkspaceDto } from "../types/api";

const AI_MODE_LABELS: Record<AiModePreference, string> = {
  QUERYMIND_API: "QueryMind API",
  BYOK: "BYOK",
};

const LAST_WORKSPACE_KEY = "qm-last-workspace-id";

export function WorkspacesPage() {
  const { authError, getIdToken } = useAuth();

  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"ALL" | AiModePreference>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceDto | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [aiModeInput, setAiModeInput] = useState<AiModePreference>("QUERYMIND_API");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingTarget, setDeletingTarget] = useState<WorkspaceDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const modKey = isMacPlatform() ? "Cmd" : "Ctrl";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadWorkspaces = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const items = await listWorkspaces(token, signal);
      setWorkspaces(items);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load workspaces. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    const controller = new AbortController();
    void loadWorkspaces(controller.signal);
    return () => controller.abort();
  }, [loadWorkspaces]);

  const stats = useMemo(() => {
    const managedCount = workspaces.filter((w) => w.aiModePreference === "QUERYMIND_API").length;
    const byokCount = workspaces.filter((w) => w.aiModePreference === "BYOK").length;
    return { total: workspaces.length, managedCount, byokCount };
  }, [workspaces]);

  const filteredWorkspaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspaces.filter((w) => {
      if (modeFilter !== "ALL" && w.aiModePreference !== modeFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        AI_MODE_LABELS[w.aiModePreference].toLowerCase().includes(q)
      );
    });
  }, [workspaces, searchQuery, modeFilter]);

  function openCreateDialog() {
    setEditing(null);
    setNameInput("");
    setAiModeInput("QUERYMIND_API");
    setFormError(null);
    setFormOpen(true);
  }

  function openEditDialog(workspace: WorkspaceDto) {
    setEditing(workspace);
    setNameInput(workspace.name);
    setAiModeInput(workspace.aiModePreference);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      setCopiedId(null);
    }
  }

  async function handleSaveWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError("Workspace name is required.");
      return;
    }
    if (trimmedName.length > 120) {
      setFormError("Workspace name must not exceed 120 characters.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const token = await getIdToken();
      if (editing) {
        const updated = await updateWorkspace(token, editing.id, {
          name: trimmedName,
          aiModePreference: aiModeInput,
        });
        setWorkspaces((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
      } else {
        const created = await createWorkspace(token, {
          name: trimmedName,
          aiModePreference: aiModeInput,
        });
        setWorkspaces((prev) => [...prev, created]);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save workspace.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const token = await getIdToken();
      await deleteWorkspace(token, deletingTarget.id);
      setWorkspaces((prev) => prev.filter((w) => w.id !== deletingTarget.id));
      setDeletingTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete workspace.",
      );
      setDeletingTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--qm-bg)] text-[var(--qm-text)]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--qm-border)] bg-[var(--qm-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="shrink-0">
              <QueryMindLogo />
            </Link>
            <span className="hidden h-4 w-px bg-[var(--qm-border)] sm:block" aria-hidden="true" />
            <span className="hidden text-xs font-medium text-[var(--qm-text-secondary)] sm:inline">
              Workspace Dashboard
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1 text-xs text-[var(--qm-text-secondary)] transition-colors hover:border-[var(--qm-border-strong)] hover:text-[var(--qm-text)] md:inline-flex cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump</span>
              <kbd className="rounded border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] px-1 font-mono text-[10px]">
                {modKey}+K
              </kbd>
            </button>

            <Link
              to="/status"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              title="System status"
            >
              <Server className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Status</span>
            </Link>

            <ThemeSegmentedControl className="hidden sm:inline-flex" />

            <UserProfileMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Heading row */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
              Workspaces
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--qm-text-secondary)]">
              Isolated environments for Oracle and PostgreSQL connections, AI provider mode,
              AST governance approvals, and query sessions.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={openCreateDialog} className="shrink-0">
            <Plus className="h-4 w-4" />
            New Workspace
          </Button>
        </div>

        {/* Real statistics strip + search/filter */}
        {!loading && workspaces.length > 0 ? (
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid grid-cols-3 gap-2.5 sm:flex sm:items-center">
              <div className="flex items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <Layers className="h-4 w-4 text-[var(--qm-accent)]" />
                <div>
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.total}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--qm-text-secondary)]">Total</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <Database className="h-4 w-4 text-[var(--qm-accent-secondary)]" />
                <div>
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.managedCount}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--qm-text-secondary)]">Managed API</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-[var(--qm-border)] bg-[var(--qm-surface)] px-3.5 py-2 shadow-[var(--qm-shadow-sm)]">
                <KeyRound className="h-4 w-4 text-[var(--qm-success)]" />
                <div>
                  <div className="text-sm font-semibold leading-none text-[var(--qm-text)]">
                    {stats.byokCount}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--qm-text-secondary)]">BYOK</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="inline-flex rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-0.5">
                {(["ALL", "QUERYMIND_API", "BYOK"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setModeFilter(mode)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      modeFilter === mode
                        ? "bg-[var(--qm-surface-elevated)] text-[var(--qm-text)] shadow-[var(--qm-shadow-sm)]"
                        : "text-[var(--qm-text-secondary)] hover:text-[var(--qm-text)]"
                    }`}
                  >
                    {mode === "ALL" ? "All" : mode === "BYOK" ? "BYOK" : "Managed"}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qm-text-muted)]" />
                <input
                  type="search"
                  aria-label="Search workspaces"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search workspaces..."
                  className="qm-input py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
            </div>
          </div>
        ) : null}

        {authError || error ? (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3.5 text-sm text-[var(--qm-error)]"
          >
            <span className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error || authError}</span>
            </span>
            <Button variant="secondary" size="sm" onClick={() => void loadWorkspaces()}>
              Retry
            </Button>
          </div>
        ) : null}

        {loading ? (
          <WorkspacesSkeleton count={3} />
        ) : workspaces.length === 0 ? (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)]">
              <FolderKanban className="h-6 w-6 text-[var(--qm-accent)]" />
            </div>
            <h2 className="text-base font-semibold text-[var(--qm-text)]">No workspaces yet</h2>
            <p className="mt-1 max-w-sm text-sm text-[var(--qm-text-secondary)]">
              Create your first workspace to configure Oracle or PostgreSQL connections and open Query Studio.
            </p>
            <Button variant="primary" size="md" className="mt-5" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Create Workspace
            </Button>
          </Card>
        ) : filteredWorkspaces.length === 0 ? (
          <Card className="py-12 text-center">
            <p className="text-sm text-[var(--qm-text-secondary)]">
              No workspaces match the current search or filter.
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => {
                setSearchQuery("");
                setModeFilter("ALL");
              }}
            >
              Reset filters
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWorkspaces.map((workspace) => (
              <Card
                key={workspace.id}
                className="flex flex-col justify-between p-5 transition-colors hover:border-[var(--qm-border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] text-[var(--qm-accent)]">
                        <Database className="h-4 w-4" />
                      </div>
                      <h2 className="truncate text-sm font-semibold text-[var(--qm-text)]">
                        {workspace.name}
                      </h2>
                    </div>
                    <Badge
                      variant={workspace.aiModePreference === "BYOK" ? "teal" : "default"}
                      className="shrink-0"
                    >
                      {AI_MODE_LABELS[workspace.aiModePreference] || workspace.aiModePreference}
                    </Badge>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] px-2.5 py-1.5">
                    <span
                      className="truncate font-mono text-[11px] text-[var(--qm-text-secondary)]"
                      title={workspace.id}
                    >
                      {workspace.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyId(workspace.id)}
                      aria-label={`Copy ID for ${workspace.name}`}
                      title="Copy workspace ID"
                      className="shrink-0 rounded p-0.5 text-[var(--qm-text-secondary)] transition-colors hover:bg-[var(--qm-accent-soft)] hover:text-[var(--qm-text)] cursor-pointer"
                    >
                      {copiedId === workspace.id ? (
                        <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <p className="mt-2.5 text-xs text-[var(--qm-text-secondary)]">
                    Updated{" "}
                    {new Date(workspace.updatedAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--qm-border)] pt-3.5">
                  <Link
                    to={`/workspaces/${workspace.id}`}
                    onClick={() => {
                      try {
                        window.localStorage.setItem(LAST_WORKSPACE_KEY, workspace.id);
                      } catch {
                        // ignore storage failures
                      }
                    }}
                    className={buttonVariants({ variant: "primary", size: "sm" })}
                  >
                    Open Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(workspace)}
                      aria-label={`Edit ${workspace.name}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingTarget(workspace)}
                      aria-label={`Delete ${workspace.name}`}
                      className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)] hover:text-[var(--qm-error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Delete</span>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {/* Distinct Add Workspace Card */}
            {!searchQuery.trim() && modeFilter === "ALL" ? (
              <button
                type="button"
                onClick={openCreateDialog}
                className="flex min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--qm-border-strong)] bg-[var(--qm-bg-secondary)]/60 p-5 text-center transition-colors hover:border-[var(--qm-accent)] hover:bg-[var(--qm-accent-soft)] cursor-pointer"
              >
                <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-md border border-[var(--qm-border)] bg-[var(--qm-surface-elevated)] text-[var(--qm-accent)]">
                  <Plus className="h-4 w-4" />
                </div>
                <span className="text-sm font-medium text-[var(--qm-text)]">Add Workspace</span>
                <span className="mt-1 text-xs text-[var(--qm-text-secondary)]">
                  Isolate dev, staging, or production databases
                </span>
              </button>
            ) : null}
          </div>
        )}
      </main>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        workspaces={workspaces}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit Workspace" : "Create Workspace"}
          description="Configure workspace name and default AI inference mode."
        >
          <form onSubmit={handleSaveWorkspace} className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3 text-xs text-[var(--qm-error)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="workspace-name"
                className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                Workspace name
              </label>
              <input
                id="workspace-name"
                type="text"
                maxLength={120}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Analytics Production"
                className="qm-input px-3 py-2"
              />
            </div>

            <div>
              <label
                htmlFor="workspace-ai-mode"
                className="mb-1.5 block text-xs font-medium text-[var(--qm-text-secondary)]"
              >
                AI provider mode
              </label>
              <select
                id="workspace-ai-mode"
                value={aiModeInput}
                onChange={(e) => setAiModeInput(e.target.value as AiModePreference)}
                className="qm-input px-3 py-2"
              >
                <option value="QUERYMIND_API">QueryMind API (Managed)</option>
                <option value="BYOK">BYOK (Bring Your Own Key)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setFormOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : editing ? (
                  "Save Changes"
                ) : (
                  "Create Workspace"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deletingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
      >
        <DialogContent
          title="Delete Workspace"
          description={
            deletingTarget
              ? `Are you sure you want to delete "${deletingTarget.name}"? Workspace resources will be purged while immutable audit logs are retained.`
              : ""
          }
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDeletingTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Workspace"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
