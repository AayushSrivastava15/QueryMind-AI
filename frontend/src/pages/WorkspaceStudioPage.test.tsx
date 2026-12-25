import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceStudioPage } from "./WorkspaceStudioPage";
import * as studioApi from "../services/studioApi";
import * as streamingApi from "../services/streamingApi";

const mockUseAuth = vi.fn();

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../services/studioApi", () => ({
  getWorkspace: vi.fn(),
  listConnections: vi.fn(),
  createConnection: vi.fn(),
  deleteConnection: vi.fn(),
  testAdHocConnection: vi.fn(),
  testSavedConnection: vi.fn(),
  fetchSchema: vi.fn(),
  refreshSchema: vi.fn(),
  validateSql: vi.fn(),
  listQuerySessions: vi.fn(),
  createQuerySession: vi.fn(),
  getQuerySession: vi.fn(),
  renameQuerySession: vi.fn(),
  deleteQuerySession: vi.fn(),
  generateIncognitoSqlTurn: vi.fn(),
  generateSqlTurn: vi.fn(),
  listByokKeys: vi.fn(),
  createByokKey: vi.fn(),
  activateByokKey: vi.fn(),
  rotateByokKey: vi.fn(),
  revokeByokKey: vi.fn(),
  fetchByokKeyHistory: vi.fn(),
  discoverLocalAiRuntimes: vi.fn().mockResolvedValue([]),
}));

vi.mock("../services/streamingApi", () => ({
  streamGenerateSqlTurn: vi.fn(),
  streamGenerateIncognitoSqlTurn: vi.fn(),
}));

describe("WorkspaceStudioPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      getIdToken: vi.fn().mockResolvedValue("mock-id-token"),
    });

    vi.mocked(studioApi.getWorkspace).mockResolvedValue({
      id: "ws-1",
      name: "Analytics Workspace",
      aiModePreference: "QUERYMIND_API",
      createdAt: "2026-12-18T00:00:00Z",
      updatedAt: "2026-12-18T00:00:00Z",
    });

    vi.mocked(studioApi.listConnections).mockResolvedValue([
      {
        id: "conn-1",
        workspaceId: "ws-1",
        label: "Sales PG",
        engine: "POSTGRESQL",
        host: "pg.example.com",
        port: 5432,
        databaseOrService: "sales_db",
        oracleServiceMode: null,
        sslMode: "VERIFY_FULL",
        defaultSchema: "public",
        username: "analyst",
        configVersion: 1,
        targetFingerprint: "fp-123",
        createdAt: "2026-12-18T00:00:00Z",
        updatedAt: "2026-12-18T00:00:00Z",
      },
    ]);

    vi.mocked(studioApi.fetchSchema).mockResolvedValue({
      workspaceId: "ws-1",
      connectionId: "conn-1",
      configVersion: 1,
      engine: "POSTGRESQL",
      introspectedAt: "2026-12-18T00:00:00Z",
      tables: [
        {
          schemaName: "public",
          tableName: "customers",
          tableType: "TABLE",
          untrustedComment: null,
          columns: [
            { name: "id", dataType: "integer", nullable: false, primaryKey: true, untrustedComment: null },
            { name: "email", dataType: "varchar", nullable: false, primaryKey: false, untrustedComment: null },
          ],
          foreignKeys: [],
        },
      ],
    });

    vi.mocked(studioApi.listQuerySessions).mockResolvedValue([]);
    vi.mocked(studioApi.listByokKeys).mockResolvedValue([]);
  });

  it("loads connections and schema and generates AST-governed SQL from natural language", async () => {
    vi.mocked(studioApi.createQuerySession).mockResolvedValue({
      id: "sess-1",
      workspaceId: "ws-1",
      connectionId: "conn-1",
      title: "List all customers",
      status: "ACTIVE",
      createdAt: "2026-12-18T00:00:00Z",
      updatedAt: "2026-12-18T00:00:00Z",
      queries: [],
    });

    vi.mocked(streamingApi.streamGenerateSqlTurn).mockImplementation(
      async (_token, _wsId, _connId, _sessId, _payload, _signal, handlers) => {
        handlers.onActivity?.({
          id: "understanding_request",
          stage: "UNDERSTANDING_REQUEST",
          label: "Understanding your request",
          message: "Request validated",
          status: "COMPLETED",
          timestamp: "2026-12-18T00:00:01Z",
          durationMs: 12,
        });
        handlers.onActivity?.({
          id: "validating_sql",
          stage: "VALIDATING_SQL",
          label: "Validating SQL security and permissions",
          message: "Policy ALLOW · SELECT",
          status: "COMPLETED",
          timestamp: "2026-12-18T00:00:02Z",
          durationMs: 8,
        });
        handlers.onToken?.({
          field: "explanation",
          delta: "Fetches customer IDs and emails.",
          timestamp: "2026-12-18T00:00:02Z",
        });
        handlers.onResult?.({
          id: "q-1",
          sessionId: "sess-1",
          connectionId: "conn-1",
          promptText: "List all customers",
          sanitizedErrorContext: null,
          needsClarification: false,
          clarificationQuestions: [],
          candidateSql: "SELECT id, email FROM customers LIMIT 10",
          explanation: "Fetches customer IDs and emails.",
          governance: {
            valid: true,
            decision: "ALLOW",
            operationType: "SELECT",
            canonicalSql: "SELECT id, email FROM customers LIMIT 10",
            astHash: "abcdef1234567890abcdef1234567890",
            violationCode: null,
            summary: "Read-only SELECT verified by AST governance.",
            warnings: [],
            referencedTables: ["customers"],
            appliedSelectRowCap: 500,
          },
          createdAt: "2026-12-18T00:00:00Z",
        });
        handlers.onDone?.({
          status: "COMPLETED",
          timestamp: "2026-12-18T00:00:02Z",
        });
      },
    );

    render(
      <MemoryRouter initialEntries={["/workspaces/ws-1"]}>
        <Routes>
          <Route path="/workspaces/:workspaceId" element={<WorkspaceStudioPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("Sales PG")).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText("customers")).toBeInTheDocument();

    const input = screen.getByLabelText(/Natural language database question/i);
    fireEvent.change(input, { target: { value: "List all customers" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate/i }));

    await waitFor(() => {
      expect(streamingApi.streamGenerateSqlTurn).toHaveBeenCalledWith(
        "mock-id-token",
        "ws-1",
        "conn-1",
        "sess-1",
        expect.objectContaining({ prompt: "List all customers" }),
        expect.any(AbortSignal),
        expect.any(Object),
      );
    });

    expect(await screen.findByText(/Policy: ALLOW · SELECT/i)).toBeInTheDocument();
    expect(screen.getByText(/Fetches customer IDs and emails/i)).toBeInTheDocument();
    expect(screen.getByText(/Completed 2 steps/i)).toBeInTheDocument();
  });

  it("renders conversational no-SQL responses without an SQL editor or approval bar", async () => {
    vi.mocked(studioApi.createQuerySession).mockResolvedValue({
      id: "sess-conv",
      workspaceId: "ws-1",
      connectionId: "conn-1",
      title: "Sales PG Session",
      status: "ACTIVE",
      createdAt: "2026-12-18T00:00:00Z",
      updatedAt: "2026-12-18T00:00:00Z",
      queries: [],
    });

    vi.mocked(streamingApi.streamGenerateSqlTurn).mockImplementation(
      async (_token, _wsId, _connId, _sessId, _payload, _signal, handlers) => {
        handlers.onResult?.({
          id: "q-hi",
          sessionId: "sess-conv",
          connectionId: "conn-1",
          promptText: "hi",
          sanitizedErrorContext: null,
          needsClarification: false,
          clarificationQuestions: [],
          candidateSql: null,
          explanation: "Hi! I'm QueryMind AI, connected to your POSTGRESQL database.",
          governance: null,
          createdAt: "2026-12-18T00:00:00Z",
        });
        handlers.onDone?.({
          status: "COMPLETED",
          timestamp: "2026-12-18T00:00:01Z",
        });
      },
    );

    render(
      <MemoryRouter initialEntries={["/workspaces/ws-1"]}>
        <Routes>
          <Route path="/workspaces/:workspaceId" element={<WorkspaceStudioPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("Sales PG")).length).toBeGreaterThanOrEqual(1);
    const input = screen.getByLabelText(/Natural language database question/i);
    fireEvent.change(input, { target: { value: "hi" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate/i }));

    expect(
      await screen.findByText(/Hi! I'm QueryMind AI, connected to your POSTGRESQL database\./i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Approve & Run/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Open in New SQL Tab/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Clarification Needed/i)).not.toBeInTheDocument();
  });

  it("renders separate AI chat tabs and SQL query tabs in their own panes", async () => {
    window.localStorage.clear();

    render(
      <MemoryRouter initialEntries={["/workspaces/ws-1"]}>
        <Routes>
          <Route path="/workspaces/:workspaceId" element={<WorkspaceStudioPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("Sales PG")).length).toBeGreaterThanOrEqual(1);

    const aiTablist = screen.getByRole("tablist", { name: "AI chat tabs" });
    const newChatTab = within(aiTablist).getByRole("tab", { name: /New Chat/i });
    expect(newChatTab).toHaveAttribute("aria-selected", "true");

    // Open Split view so both AI chat tabs and SQL query tabs are visible simultaneously
    fireEvent.click(screen.getByRole("button", { name: /Split/i }));

    const sqlTablist = await screen.findByRole("tablist", { name: "SQL query tabs" });
    expect(sqlTablist).not.toBe(aiTablist);

    // Add a new SQL tab with "+" inside the SQL pane
    fireEvent.click(within(sqlTablist).getByRole("button", { name: "New SQL tab" }));
    const query2Tab = await within(sqlTablist).findByRole("tab", { name: /Query 2/i });
    expect(query2Tab).toHaveAttribute("aria-selected", "true");
    // AI chat tab remains independently selected in its own pane
    expect(newChatTab).toHaveAttribute("aria-selected", "true");

    // Close Query 2 tab
    fireEvent.click(within(sqlTablist).getByRole("button", { name: "Close Query 2" }));
    expect(within(sqlTablist).queryByRole("tab", { name: /Query 2/i })).not.toBeInTheDocument();
  });

  it("opens Saved Query in a new tab and applies saved Database Preferences to Add Connection", async () => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "qm.user.preferences.v1",
      JSON.stringify({
        defaultAiMode: "QUERYMIND_API",
        defaultLocalRuntime: "ollama",
        defaultEngine: "ORACLE",
        defaultSslMode: "VERIFY_FULL",
        defaultEnvironment: "Production",
      }),
    );

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/workspaces/ws-1",
            state: { openSql: "SELECT 1 FROM dual", openSqlTitle: "Health Check" },
          },
        ]}
      >
        <Routes>
          <Route path="/workspaces/:workspaceId" element={<WorkspaceStudioPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("Sales PG")).length).toBeGreaterThanOrEqual(1);

    const savedTab = await screen.findByRole("tab", { name: /Health Check/i });
    expect(savedTab).toHaveAttribute("aria-selected", "true");

    // Add Connection modal should inherit saved Oracle + 1521 + VERIFY_FULL defaults
    fireEvent.click(screen.getByRole("button", { name: /Add Connection/i }));
    expect(await screen.findByLabelText(/Port/i)).toHaveValue(1521);
  });
});
