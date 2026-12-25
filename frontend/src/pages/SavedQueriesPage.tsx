import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { EnterpriseShell } from "../components/layout/EnterpriseShell";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { useAuth } from "../features/auth/AuthContext";
import {
  readWorkspaceSqlTabs,
  setLastWorkspaceId,
  type PersistedStudioTabSummary,
} from "../lib/workspacePrefs";
import {
  createSavedQueryApi,
  deleteSavedQueryApi,
  listSavedQueriesApi,
  updateSavedQueryApi,
} from "../services/studioApi";
import { listWorkspaces } from "../services/workspaceApi";
import type { DatabaseEngine, SavedQueryDto, WorkspaceDto } from "../types/api";

export function SavedQueriesPage() {
  const { getIdToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [saved, setSaved] = useState<SavedQueryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [sql, setSql] = useState("");
  const [engine, setEngine] = useState<DatabaseEngine>("POSTGRESQL");
  const [workspaceId, setWorkspaceId] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const [wsList, queries] = await Promise.all([
          listWorkspaces(token),
          listSavedQueriesApi(token),
        ]);
        setWorkspaces(wsList);
        setSaved(queries);
        if (wsList.length > 0 && !workspaceId) {
          setWorkspaceId(wsList[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load saved queries.");
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]); // eslint-disable-line react-hooks/exhaustive-deps

  const studioTabs = useMemo(() => {
    const all: { workspace: WorkspaceDto; tab: PersistedStudioTabSummary }[] = [];
    for (const ws of workspaces) {
      for (const tab of readWorkspaceSqlTabs(ws.id)) {
        all.push({ workspace: ws, tab });
      }
    }
    return all;
  }, [workspaces]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      setCopiedId(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !sql.trim() || !workspaceId) return;
    setSaving(true);
    setError(null);
    try {
      const token = await getIdToken();
      const payload = {
        name: name.trim(),
        sql: sql.trim(),
        engine,
        workspaceId,
      };
      if (editingId) {
        const updated = await updateSavedQueryApi(token, editingId, payload);
        setSaved((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      } else {
        const created = await createSavedQueryApi(token, payload);
        setSaved((prev) => [created, ...prev]);
      }
      setFormOpen(false);
      setEditingId(null);
      setName("");
      setSql("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save query.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const token = await getIdToken();
      await deleteSavedQueryApi(token, id);
      setSaved((prev) => prev.filter((q) => q.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete saved query.");
    }
  };

  return (
    <EnterpriseShell
      breadcrumb="Saved Queries"
      workspaces={workspaces}
      headerAction={
        <Button
          variant="primary"
          size="sm"
          disabled={workspaces.length === 0}
          onClick={() => {
            setEditingId(null);
            setName("");
            setSql("");
            setFormOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New Saved Query
        </Button>
      }
    >
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--qm-text)]">
          Saved Queries
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--qm-text-secondary)]">
          Reusable SQL templates synced across devices alongside your active Query Studio tabs.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--qm-error)]/30 bg-[var(--qm-error-soft)] p-3 text-xs text-[var(--qm-error)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {formOpen ? (
        <Card className="mb-6 p-5">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <h2 className="text-sm font-semibold text-[var(--qm-text)]">
              {editingId ? "Edit Saved Query" : "Save SQL Query"}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Query name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Active users count"
                  className="qm-input px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Engine
                </label>
                <Select<DatabaseEngine>
                  value={engine}
                  onValueChange={setEngine}
                  options={[
                    { value: "POSTGRESQL", label: "PostgreSQL" },
                    { value: "ORACLE", label: "Oracle" },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                  Workspace
                </label>
                <Select<string>
                  value={workspaceId}
                  onValueChange={setWorkspaceId}
                  options={
                    workspaces.length > 0
                      ? workspaces.map((w) => ({ value: w.id, label: w.name }))
                      : [{ value: "", label: "No workspace" }]
                  }
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--qm-text-secondary)]">
                SQL
              </label>
              <textarea
                rows={4}
                required
                value={sql}
                onChange={(e) => setSql(e.target.value)}
                placeholder="SELECT COUNT(*) FROM users;"
                className="qm-input p-3 font-mono text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? "Saving…" : "Save Query"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-[var(--qm-text)]">
          Saved Library ({saved.length})
        </h2>
        {loading ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        ) : saved.length === 0 ? (
          <Card className="py-10 text-center">
            <Bookmark className="mx-auto mb-2.5 h-6 w-6 text-[var(--qm-text-muted)]" />
            <p className="text-sm font-medium text-[var(--qm-text)]">No saved queries yet</p>
            <p className="mt-1 text-xs text-[var(--qm-text-secondary)]">
              Save frequently used SQL statements for cross-device reuse in Query Studio.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {saved.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--qm-text)]">
                      {item.name}
                    </h3>
                    <Badge variant="default">
                      {item.engine === "ORACLE" ? "Oracle" : "PostgreSQL"}
                    </Badge>
                  </div>
                  <pre className="mt-2.5 max-h-28 overflow-auto rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-2.5 font-mono text-[11px] text-[var(--qm-text-secondary)]">
                    {item.sql}
                  </pre>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleCopy(item.id, item.sql)}
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-[var(--qm-success)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copy
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingId(item.id);
                        setName(item.name);
                        setSql(item.sql);
                        setEngine(item.engine);
                        setWorkspaceId(item.workspaceId);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleDelete(item.id)}
                      className="text-[var(--qm-error)] hover:bg-[var(--qm-error-soft)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {item.workspaceId ? (
                    <Link
                      to={`/workspaces/${item.workspaceId}`}
                      state={{ openSql: item.sql, openSqlTitle: item.name }}
                      onClick={() => setLastWorkspaceId(item.workspaceId)}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Open Studio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-[var(--qm-text)]">
          Open Studio SQL Tabs ({studioTabs.length})
        </h2>
        {studioTabs.length === 0 ? (
          <Card className="py-8 text-center text-xs text-[var(--qm-text-muted)]">
            No non-empty SQL tabs found in local Studio storage yet.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {studioTabs.map(({ workspace, tab }) => (
              <Card key={`${workspace.id}:${tab.id}`} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-[var(--qm-text)]">
                    {tab.title}
                  </span>
                  <Badge variant="default">{workspace.name}</Badge>
                </div>
                <pre className="mt-2 max-h-24 overflow-auto rounded-lg border border-[var(--qm-border)] bg-[var(--qm-bg-secondary)] p-2.5 font-mono text-[11px] text-[var(--qm-text-secondary)]">
                  {tab.sql}
                </pre>
                <div className="mt-3 flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleCopy(tab.id, tab.sql)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                  <Link
                    to={`/workspaces/${workspace.id}`}
                    state={{ openSql: tab.sql, openSqlTitle: tab.title }}
                    onClick={() => setLastWorkspaceId(workspace.id)}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    Open Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </EnterpriseShell>
  );
}
