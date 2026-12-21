import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Edit3,
  FolderKanban,
  Loader2,
  LogOut,
  Plus,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { QueryMindLogo } from "../components/brand/QueryMindLogo";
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
  BYOK: "Bring Your Own Key",
};

export function WorkspacesPage() {
  const { user, profile, authError, getIdToken, signOut } = useAuth();

  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceDto | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [aiModeInput, setAiModeInput] = useState<AiModePreference>("QUERYMIND_API");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingTarget, setDeletingTarget] = useState<WorkspaceDto | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    <div className="min-h-screen bg-[#080B12] text-[#F5F7FF]">
      <header className="border-b border-white/10 bg-[#080B12]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/">
              <QueryMindLogo />
            </Link>
            <Badge variant="default" className="hidden sm:inline-flex">
              <ShieldCheck className="mr-1 h-3 w-3 text-[#8B7CFF]" />
              {profile?.role || "APPLICATION_USER"}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#929CB2] sm:inline">
              {profile?.email || user?.email}
            </span>
            <Link
              to="/status"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Server className="h-3.5 w-3.5" />
              Status
            </Link>
            <Button variant="secondary" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FF]">
              Workspaces
            </h1>
            <p className="mt-1 text-sm text-[#929CB2]">
              Each workspace isolates your database connections, AI mode preferences, and query sessions.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            New Workspace
          </Button>
        </div>

        {authError || error ? (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error || authError}</span>
          </div>
        ) : null}

        {loading ? (
          <WorkspacesSkeleton count={3} />
        ) : workspaces.length === 0 ? (
          <Card className="flex flex-col items-center justify-center border-white/10 bg-[#0D1220] py-16 text-center">
            <FolderKanban className="mb-3 h-8 w-8 text-[#8B7CFF]" />
            <h2 className="text-base font-medium text-[#F5F7FF]">No workspaces yet</h2>
            <p className="mt-1 max-w-sm text-sm text-[#929CB2]">
              Create a workspace to organize your Oracle and PostgreSQL connections.
            </p>
            <Button variant="primary" size="sm" className="mt-5" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Create Workspace
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((workspace) => (
              <Card
                key={workspace.id}
                className="flex flex-col justify-between border-white/10 bg-[#0D1220] p-5 transition-colors hover:border-white/20"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#F5F7FF] break-words">
                      {workspace.name}
                    </h2>
                    <Badge variant="default" className="shrink-0 text-[11px]">
                      {AI_MODE_LABELS[workspace.aiModePreference] || workspace.aiModePreference}
                    </Badge>
                  </div>
                  <p className="mt-3 font-mono text-[11px] text-[#64748B]">
                    ID: {workspace.id}
                  </p>
                  <p className="mt-1 text-xs text-[#929CB2]">
                    Updated {new Date(workspace.updatedAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <Link
                    to={`/workspaces/${workspace.id}`}
                    className={buttonVariants({ variant: "primary", size: "sm" })}
                  >
                    Open Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(workspace)}
                      aria-label={`Edit ${workspace.name}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingTarget(workspace)}
                      aria-label={`Delete ${workspace.name}`}
                      className="text-red-300 hover:bg-red-500/10 hover:text-red-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit Workspace" : "Create Workspace"}
          description="Configure workspace name and default AI inference mode."
        >
          <form onSubmit={handleSaveWorkspace} className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div>
              <label htmlFor="workspace-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Workspace name
              </label>
              <input
                id="workspace-name"
                type="text"
                maxLength={120}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Analytics Production"
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-2 text-sm text-[#F5F7FF] placeholder:text-[#475569] focus:border-[#8B7CFF] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="workspace-ai-mode" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                AI provider mode
              </label>
              <select
                id="workspace-ai-mode"
                value={aiModeInput}
                onChange={(e) => setAiModeInput(e.target.value as AiModePreference)}
                className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#8B7CFF] focus:outline-none"
              >
                <option value="QUERYMIND_API">QueryMind API (Managed Trial)</option>
                <option value="BYOK">BYOK (Bring Your Own Key)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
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
          <div className="flex justify-end gap-2.5 pt-2">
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
              variant="primary"
              size="sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="bg-red-600 hover:bg-red-500"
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
