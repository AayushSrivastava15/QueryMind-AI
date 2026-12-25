import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Columns3,
  Copy,
  Database,
  Download,
  FileCode2,
  History,
  Lock,
  MessageSquare,
  MoreVertical,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  Terminal,
} from 'lucide-react';
import { QueryMindCubeIcon } from './BrandLogo.tsx';

type DialectKey = 'postgres' | 'oracle';
type InspectorTab = 'results' | 'activity' | 'validation';
type TabKey = 'chat' | 'sales' | 'employee';
type SortDir = 'asc' | 'desc';

interface ResultColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  kind?: 'text' | 'number' | 'currency';
}

type ResultRow = Record<string, string | number>;

interface TabScenario {
  id: TabKey;
  tabLabel: string;
  table: string;
  prompt: string;
  summaryPrefix: string;
  summarySuffix: string;
  rowCapLabel: string;
  totalRowsLabel: string;
  rowCountLabel: string;
  oracleLatency: string;
  postgresLatency: string;
  oracleLines: string[];
  postgresLines: string[];
  columns: ResultColumn[];
  rows: ResultRow[];
  csvFilename: string;
  rowBoundOracle: string;
  rowBoundPostgres: string;
}

const SIDEBAR_ITEMS = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'sql', label: 'SQL Workspace', icon: FileCode2 },
  { id: 'connections', label: 'Connections', icon: Database },
  { id: 'history', label: 'History', icon: History },
  { id: 'saved', label: 'Saved Queries', icon: CheckCircle2 },
] as const;

const SCHEMA_TABLES: { name: string; rows: string; columns: string[]; tab: TabKey }[] = [
  { name: 'employees', rows: '14,820', columns: ['id', 'department', 'salary', 'hired_at'], tab: 'chat' },
  { name: 'departments', rows: '12', columns: ['id', 'name', 'cost_center', 'budget'], tab: 'sales' },
  { name: 'payroll_runs', rows: '196', columns: ['run_id', 'period', 'total_payout', 'status'], tab: 'employee' },
];

const SCENARIOS: Record<TabKey, TabScenario> = {
  chat: {
    id: 'chat',
    tabLabel: 'Chat',
    table: 'employees',
    prompt: 'Show top 10 departments by total salary with headcount and average salary.',
    summaryPrefix: 'Generated a read-only aggregation on',
    summarySuffix: 'syntax with an explicit 10-row cap. Ready for AST verification and approval.',
    rowCapLabel: 'Showing 8 of 10 rows',
    totalRowsLabel: '10 rows',
    rowCountLabel: '14 tables',
    oracleLatency: '38ms',
    postgresLatency: '29ms',
    oracleLines: [
      'SELECT department,',
      '       COUNT(*) AS headcount,',
      '       SUM(salary) AS total_salary,',
      '       ROUND(AVG(salary)) AS avg_salary',
      'FROM employees',
      'GROUP BY department',
      'ORDER BY total_salary DESC',
      'FETCH FIRST 10 ROWS ONLY;',
    ],
    postgresLines: [
      'SELECT department,',
      '       COUNT(*) AS headcount,',
      '       SUM(salary) AS total_salary,',
      '       ROUND(AVG(salary)) AS avg_salary',
      'FROM employees',
      'GROUP BY department',
      'ORDER BY total_salary DESC',
      'LIMIT 10;',
    ],
    columns: [
      { key: 'department', label: 'department', kind: 'text' },
      { key: 'headcount', label: 'headcount', align: 'right', kind: 'number' },
      { key: 'total_salary', label: 'total_salary', align: 'right', kind: 'currency' },
      { key: 'avg_salary', label: 'avg_salary', align: 'right', kind: 'currency' },
    ],
    rows: [
      { rank: 1, department: 'Engineering', headcount: 248, total_salary: 28450000, avg_salary: 114718 },
      { rank: 2, department: 'Product', headcount: 142, total_salary: 18720000, avg_salary: 131831 },
      { rank: 3, department: 'Sales', headcount: 118, total_salary: 12660000, avg_salary: 107288 },
      { rank: 4, department: 'Marketing', headcount: 84, total_salary: 9180000, avg_salary: 109286 },
      { rank: 5, department: 'Finance', headcount: 68, total_salary: 7960000, avg_salary: 117059 },
      { rank: 6, department: 'Operations', headcount: 74, total_salary: 6420000, avg_salary: 86757 },
      { rank: 7, department: 'Security', headcount: 42, total_salary: 5890000, avg_salary: 140238 },
      { rank: 8, department: 'Design', headcount: 39, total_salary: 4680000, avg_salary: 120000 },
    ],
    csvFilename: 'department_salaries.csv',
    rowBoundOracle: 'FETCH FIRST 10',
    rowBoundPostgres: 'LIMIT 10',
  },
  sales: {
    id: 'sales',
    tabLabel: 'sales_analysis.sql',
    table: 'departments',
    prompt: 'Show top 5 departments ranked by quarterly budget and current spend.',
    summaryPrefix: 'Generated a read-only budget report on',
    summarySuffix: 'syntax with an explicit 5-row cap. Ready for AST verification and approval.',
    rowCapLabel: 'Showing 5 of 5 rows',
    totalRowsLabel: '5 rows',
    rowCountLabel: '14 tables',
    oracleLatency: '24ms',
    postgresLatency: '19ms',
    oracleLines: [
      'SELECT name AS department,',
      '       cost_center,',
      '       budget AS q_budget,',
      '       ROUND(spend / budget * 100) AS util_pct',
      'FROM departments',
      'ORDER BY q_budget DESC',
      'FETCH FIRST 5 ROWS ONLY;',
    ],
    postgresLines: [
      'SELECT name AS department,',
      '       cost_center,',
      '       budget AS q_budget,',
      '       ROUND(spend / budget * 100) AS util_pct',
      'FROM departments',
      'ORDER BY q_budget DESC',
      'LIMIT 5;',
    ],
    columns: [
      { key: 'department', label: 'department', kind: 'text' },
      { key: 'cost_center', label: 'cost_center', align: 'right', kind: 'text' },
      { key: 'q_budget', label: 'q_budget', align: 'right', kind: 'currency' },
      { key: 'util_pct', label: 'util_pct', align: 'right', kind: 'number' },
    ],
    rows: [
      { rank: 1, department: 'Engineering', cost_center: 'CC-101', q_budget: 8200000, util_pct: 91 },
      { rank: 2, department: 'Product', cost_center: 'CC-104', q_budget: 5400000, util_pct: 87 },
      { rank: 3, department: 'Sales', cost_center: 'CC-202', q_budget: 4100000, util_pct: 94 },
      { rank: 4, department: 'Marketing', cost_center: 'CC-208', q_budget: 2950000, util_pct: 82 },
      { rank: 5, department: 'Security', cost_center: 'CC-112', q_budget: 1850000, util_pct: 79 },
    ],
    csvFilename: 'sales_budget_analysis.csv',
    rowBoundOracle: 'FETCH FIRST 5',
    rowBoundPostgres: 'LIMIT 5',
  },
  employee: {
    id: 'employee',
    tabLabel: 'employee_report.sql',
    table: 'payroll_runs',
    prompt: 'List the 5 most recent payroll runs with total payout and status.',
    summaryPrefix: 'Generated a read-only audit query on',
    summarySuffix: 'syntax with an explicit 5-row cap. Ready for AST verification and approval.',
    rowCapLabel: 'Showing 5 of 5 rows',
    totalRowsLabel: '5 rows',
    rowCountLabel: '14 tables',
    oracleLatency: '31ms',
    postgresLatency: '22ms',
    oracleLines: [
      'SELECT run_id,',
      '       period,',
      '       total_payout,',
      '       status',
      'FROM payroll_runs',
      'ORDER BY period DESC',
      'FETCH FIRST 5 ROWS ONLY;',
    ],
    postgresLines: [
      'SELECT run_id,',
      '       period,',
      '       total_payout,',
      '       status',
      'FROM payroll_runs',
      'ORDER BY period DESC',
      'LIMIT 5;',
    ],
    columns: [
      { key: 'run_id', label: 'run_id', kind: 'text' },
      { key: 'period', label: 'period', align: 'right', kind: 'text' },
      { key: 'total_payout', label: 'total_payout', align: 'right', kind: 'currency' },
      { key: 'status', label: 'status', align: 'right', kind: 'text' },
    ],
    rows: [
      { rank: 1, run_id: 'PR-2026-12', period: '2026-12', total_payout: 7840000, status: 'Settled' },
      { rank: 2, run_id: 'PR-2026-11', period: '2026-11', total_payout: 7790000, status: 'Settled' },
      { rank: 3, run_id: 'PR-2026-10', period: '2026-10', total_payout: 7650000, status: 'Settled' },
      { rank: 4, run_id: 'PR-2026-09', period: '2026-09', total_payout: 7580000, status: 'Settled' },
      { rank: 5, run_id: 'PR-2026-08', period: '2026-08', total_payout: 7490000, status: 'Audited' },
    ],
    csvFilename: 'payroll_runs_report.csv',
    rowBoundOracle: 'FETCH FIRST 5',
    rowBoundPostgres: 'LIMIT 5',
  },
};

const TAB_ORDER: TabKey[] = ['chat', 'sales', 'employee'];

const DIALECT_META: Record<DialectKey, { label: string; connection: string }> = {
  oracle: { label: 'Oracle', connection: 'Oracle (Prod)' },
  postgres: { label: 'PostgreSQL', connection: 'PostgreSQL (Analytics)' },
};

const SQL_KEYWORDS = new Set([
  'SELECT',
  'FROM',
  'GROUP',
  'BY',
  'ORDER',
  'FETCH',
  'FIRST',
  'ROWS',
  'ONLY',
  'LIMIT',
  'AS',
  'DESC',
  'SUM',
  'COUNT',
  'ROUND',
  'AVG',
]);

const SQL_IDENTIFIERS = new Set([
  'department',
  'name',
  'cost_center',
  'budget',
  'spend',
  'q_budget',
  'util_pct',
  'run_id',
  'period',
  'total_payout',
  'status',
  'salary',
  'total_salary',
  'headcount',
  'avg_salary',
  'employees',
  'departments',
  'payroll_runs',
]);

function renderHighlightedSql(line: string) {
  const tokens = line.split(/(\s+|,|\(|\)|;|\/|\*)/);
  return tokens.map((token, idx) => {
    const upper = token.toUpperCase();
    if (SQL_KEYWORDS.has(upper)) {
      return (
        <span key={`${idx}-${token}`} className="text-[#E2B4BD]">
          {token}
        </span>
      );
    }
    if (/^\d+$/.test(token)) {
      return (
        <span key={`${idx}-${token}`} className="text-[#C5D4E8]">
          {token}
        </span>
      );
    }
    if (SQL_IDENTIFIERS.has(token)) {
      return (
        <span key={`${idx}-${token}`} className="text-[#D8DEE9]">
          {token}
        </span>
      );
    }
    return (
      <span key={`${idx}-${token}`} className="text-[#9CA3AF]">
        {token}
      </span>
    );
  });
}

function formatCell(value: string | number, col: ResultColumn): string {
  if (typeof value === 'number') {
    if (col.kind === 'currency') return value.toLocaleString('en-US');
    if (col.key === 'util_pct') return `${value}%`;
    return String(value);
  }
  return value;
}

export function WorkspacePreview() {
  const [sidebarActive, setSidebarActive] = useState('chat');
  const [activeTab, setActiveTab] = useState<TabKey>('chat');
  const [dialect, setDialect] = useState<DialectKey>('oracle');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('results');
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [justExecuted, setJustExecuted] = useState(false);
  const [execLatency, setExecLatency] = useState('38ms');
  const [expandedTable, setExpandedTable] = useState('employees');
  const [sortState, setSortState] = useState<{ key: string; dir: SortDir } | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);

  const quickMenuRef = useRef<HTMLDivElement>(null);

  const scenario = SCENARIOS[activeTab];
  const dialectInfo = DIALECT_META[dialect];
  const sqlLines = dialect === 'oracle' ? scenario.oracleLines : scenario.postgresLines;
  const plainSql = sqlLines.join('\n');
  const activeLine = sqlLines.length - 1;

  useEffect(() => {
    setExecLatency(dialect === 'oracle' ? scenario.oracleLatency : scenario.postgresLatency);
  }, [dialect, scenario.oracleLatency, scenario.postgresLatency]);

  useEffect(() => {
    setSortState(null);
  }, [activeTab]);

  useEffect(() => {
    if (!quickOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      if (quickMenuRef.current && !quickMenuRef.current.contains(event.target as Node)) {
        setQuickOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQuickOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [quickOpen]);

  const sortedRows = useMemo(() => {
    if (!sortState) return scenario.rows;
    const { key, dir } = sortState;
    return [...scenario.rows].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (typeof av === 'number' && typeof bv === 'number') {
        return dir === 'asc' ? av - bv : bv - av;
      }
      return dir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [scenario.rows, sortState]);

  const selectTab = (tab: TabKey) => {
    setActiveTab(tab);
    const matchingTable = SCHEMA_TABLES.find((t) => t.tab === tab);
    if (matchingTable) {
      setExpandedTable(matchingTable.name);
    }
    if (tab === 'chat') setSidebarActive('chat');
    if (tab === 'sales') setSidebarActive('sql');
    if (tab === 'employee') setSidebarActive('saved');
  };

  const handleSidebarClick = (id: (typeof SIDEBAR_ITEMS)[number]['id']) => {
    setSidebarActive(id);
    if (id === 'chat') {
      selectTab('chat');
      setInspectorTab('results');
    } else if (id === 'sql') {
      selectTab('sales');
      setInspectorTab('results');
    } else if (id === 'connections') {
      setDialect((prev) => (prev === 'oracle' ? 'postgres' : 'oracle'));
    } else if (id === 'history') {
      setInspectorTab('activity');
    } else if (id === 'saved') {
      selectTab('employee');
      setInspectorTab('results');
    }
  };

  const handleTableClick = (tableName: string, tab: TabKey) => {
    setExpandedTable((prev) => (prev === tableName ? '' : tableName));
    selectTab(tab);
  };

  const handleSort = (key: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'desc' };
      return { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' };
    });
  };

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(plainSql).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleExport = () => {
    const header = ['#', ...scenario.columns.map((c) => c.label)].join(',');
    const body = sortedRows
      .map((row, idx) =>
        [
          idx + 1,
          ...scenario.columns.map((c) => {
            const raw = String(row[c.key] ?? '');
            return raw.includes(',') ? `"${raw.replace(/"/g, '""')}"` : raw;
          }),
        ].join(','),
      )
      .join('\n');
    const csv = `${header}\n${body}`;

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = scenario.csvFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
  };

  const handleExecute = () => {
    if (executing) return;
    setExecuting(true);
    setJustExecuted(false);
    setInspectorTab('results');
    window.setTimeout(() => {
      setExecLatency(dialect === 'oracle' ? scenario.oracleLatency : scenario.postgresLatency);
      setExecuting(false);
      setJustExecuted(true);
      window.setTimeout(() => setJustExecuted(false), 1400);
    }, 450);
  };

  const toggleDialect = () => {
    setDialect((prev) => (prev === 'oracle' ? 'postgres' : 'oracle'));
  };

  return (
    <section id="workspace" className="relative z-10 scroll-mt-20 pb-24 pt-2 sm:pb-32">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0D0F13] shadow-[0_40px_110px_-22px_rgba(0,0,0,0.94),inset_0_1px_0_rgba(226,236,255,0.16)]"
        >
          {/* Desktop IDE Window Chrome */}
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0A0C10] px-4 py-2.5 text-[11.5px] text-[#8B929E]">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-white/[0.16]" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
              </div>
              <span className="truncate font-mono text-[11.5px] text-[#C8CFD8]">
                QueryMind AI — prod-cluster-01
              </span>
            </div>

            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10.5px] text-[#A0A4AA]">
                <Lock className="h-2.5 w-2.5 text-emerald-400" />
                <span>TLS 1.3 · Read-Only</span>
              </span>
              <div ref={quickMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setQuickOpen((open) => !open)}
                  aria-expanded={quickOpen}
                  aria-label="Open quick switcher"
                  className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#14171B] px-2 py-0.5 font-mono text-[10.5px] text-[#A0A4AA] transition-colors hover:border-white/[0.24] hover:text-[#F5F6F7] cursor-pointer"
                >
                  <Search className="h-2.5 w-2.5" />
                  <span>⌘K</span>
                </button>
                {quickOpen && (
                  <div className="absolute right-0 top-full z-30 mt-2 w-60 overflow-hidden rounded-xl border border-white/[0.14] bg-[#12151B] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
                    <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#737982]">
                      Jump to query
                    </p>
                    {TAB_ORDER.map((key) => {
                      const item = SCENARIOS[key];
                      const active = activeTab === key;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            selectTab(item.id);
                            setInspectorTab('results');
                            setQuickOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1D222B] text-[#F5F6F7]'
                              : 'text-[#A0A4AA] hover:bg-white/[0.05] hover:text-[#F5F6F7]'
                          }`}
                        >
                          <span className="truncate font-mono">{item.tabLabel}</span>
                          {active && <Check className="h-3 w-3 text-emerald-400" />}
                        </button>
                      );
                    })}
                    <div className="my-1 h-px bg-white/[0.08]" />
                    <button
                      type="button"
                      onClick={() => {
                        toggleDialect();
                        setQuickOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] text-[#A0A4AA] transition-colors hover:bg-white/[0.05] hover:text-[#F5F6F7] cursor-pointer"
                    >
                      <span>Switch dialect</span>
                      <span className="font-mono text-[10.5px] text-[#D8DEE9]">
                        {dialect === 'oracle' ? '→ PostgreSQL' : '→ Oracle'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid min-h-[560px] grid-cols-1 lg:grid-cols-[248px_1fr]">
            {/* Left Sidebar */}
            <aside className="hidden flex-col border-r border-white/[0.08] bg-[#101216] p-4 lg:flex">
              <div className="mb-5 flex items-center gap-2.5 px-2 text-[#F5F6F7]">
                <QueryMindCubeIcon className="h-5 w-5 shrink-0" />
                <span className="text-[13.5px] font-medium tracking-[-0.01em]">QueryMind AI</span>
              </div>

              <div className="space-y-1">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = sidebarActive === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSidebarClick(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'border border-white/[0.09] bg-[#1A1D22] text-[#F5F6F7]'
                          : 'border border-transparent text-[#A0A4AA] hover:bg-white/[0.04] hover:text-[#F5F6F7]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Schema Explorer */}
              <div className="mt-6 border-t border-white/[0.07] pt-4">
                <p className="mb-2 px-2 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#737982]">
                  Schema Explorer
                </p>
                <div className="space-y-1">
                  {SCHEMA_TABLES.map((table) => {
                    const isOpen = expandedTable === table.name;
                    const isTarget = scenario.table === table.name;
                    return (
                      <div key={table.name}>
                        <button
                          type="button"
                          onClick={() => handleTableClick(table.name, table.tab)}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[12px] transition-colors cursor-pointer ${
                            isTarget
                              ? 'bg-white/[0.05] text-[#F5F6F7]'
                              : 'text-[#C8CFD8] hover:bg-white/[0.04]'
                          }`}
                        >
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <ChevronRight
                              className={`h-3 w-3 shrink-0 text-[#737982] transition-transform ${
                                isOpen ? 'rotate-90' : ''
                              }`}
                            />
                            <Table2 className="h-3 w-3 shrink-0 text-[#8BA4D0]" />
                            <span className="truncate font-mono">{table.name}</span>
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-[#646B76]">
                            {table.rows}
                          </span>
                        </button>
                        {isOpen && (
                          <div className="ml-6 mt-0.5 space-y-0.5 border-l border-white/[0.07] pb-1 pl-2.5">
                            {table.columns.map((col) => (
                              <div
                                key={col}
                                className="flex items-center gap-1.5 py-0.5 font-mono text-[11px] text-[#8B929E]"
                              >
                                <Columns3 className="h-2.5 w-2.5 text-[#5A6270]" />
                                <span>{col}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-auto border-t border-white/[0.07] pt-4 text-[11px] text-[#737982]">
                <p className="uppercase tracking-[0.08em]">Active Session</p>
                <p className="mt-1 font-mono text-[#A0A4AA]">tenant_prod_ro</p>
              </div>
            </aside>

            {/* Right Workspace Area */}
            <div className="flex min-w-0 flex-col">
              {/* Top Multi-tab Bar & Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0F1115] px-4 py-2.5 sm:px-5">
                <div className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto">
                  {TAB_ORDER.map((tabId) => {
                    const tab = SCENARIOS[tabId];
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => selectTab(tab.id)}
                        className={`shrink-0 rounded-md px-3 py-1.5 text-[12px] transition-colors cursor-pointer ${
                          isActive
                            ? 'border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7]'
                            : 'text-[#737982] hover:bg-white/[0.04] hover:text-[#A0A4AA]'
                        }`}
                      >
                        {tab.tabLabel}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (TAB_ORDER.indexOf(activeTab) + 1) % TAB_ORDER.length;
                      selectTab(TAB_ORDER[nextIdx]);
                    }}
                    title="Cycle sample query"
                    aria-label="Cycle sample query"
                    className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#737982] transition-colors hover:bg-white/[0.04] hover:text-[#F5F6F7] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="workspace-dialect-toggle"
                    onClick={toggleDialect}
                    title="Click to switch database dialect"
                    className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#14171B] px-3 py-1 text-[12px] text-[#E5E7EB] transition-colors hover:border-white/[0.24] cursor-pointer"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span>{dialectInfo.connection}</span>
                  </button>
                  <button
                    type="button"
                    id="workspace-run-btn"
                    onClick={handleExecute}
                    aria-label="Run query"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.12] bg-[#1A1D22] text-[#F5F6F7] transition-colors hover:bg-white/[0.14] cursor-pointer"
                  >
                    {executing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                  </button>
                  <span className="hidden h-7 w-7 items-center justify-center text-[#737982] sm:inline-flex">
                    <MoreVertical className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>

              {/* Split Main Pane: AI + SQL Editor | Results / Activity / Validation */}
              <div className="grid flex-1 grid-cols-1 divide-y divide-white/[0.08] xl:grid-cols-[1.15fr_1fr] xl:divide-x xl:divide-y-0">
                {/* Conversational AI + CodeMirror-style SQL Editor */}
                <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#1A1D22] text-[11px] font-medium text-[#F5F6F7]">
                      Q
                    </div>
                    <div className="rounded-xl border border-white/[0.09] bg-[#14171B] px-4 py-2.5 text-[13.5px] text-[#E5E7EB]">
                      {scenario.prompt}
                    </div>
                  </div>

                  {/* AI Assistant Summary */}
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-[#171B22] text-[#DCE6FF]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-[#A0A4AA]">
                      <p>
                        {scenario.summaryPrefix}{' '}
                        <span className="font-mono text-[#D8DEE9]">{scenario.table}</span> using{' '}
                        <span className="text-[#F5F6F7]">{dialectInfo.label}</span>{' '}
                        {scenario.summarySuffix}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0D10]">
                    <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#14171B]/90 px-4 py-2.5 text-[11.5px] text-[#A0A4AA]">
                      <span className="inline-flex items-center gap-2">
                        <Terminal className="h-3.5 w-3.5 text-[#737982]" />
                        <span>Generated SQL ({dialectInfo.label})</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[#A0A4AA] transition-colors hover:bg-white/[0.06] hover:text-[#F5F6F7] cursor-pointer"
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <div className="flex-1 overflow-x-auto px-3 py-4 font-mono text-[13px] leading-7">
                      {sqlLines.map((line, i) => {
                        const isActiveLine = i === activeLine;
                        return (
                          <div
                            key={`${activeTab}-${dialect}-${i}`}
                            className={`flex gap-4 whitespace-pre rounded px-2 ${
                              isActiveLine
                                ? 'border-l-2 border-[#DCE6FF]/60 bg-white/[0.035]'
                                : 'border-l-2 border-transparent'
                            }`}
                          >
                            <span className="w-4 select-none text-right text-[#4B5563] tabular-nums">
                              {i + 1}
                            </span>
                            <span>{renderHighlightedSql(line)}</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#111318] px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#A0A4AA]">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        <span>AST Validated · Read-only SELECT</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleExecute}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                          justExecuted
                            ? 'bg-emerald-400 text-[#08090B]'
                            : 'bg-[#F5F6F7] text-[#08090B] hover:bg-white'
                        }`}
                      >
                        {executing ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : justExecuted ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Play className="h-3 w-3 fill-current" />
                        )}
                        <span>
                          {executing ? 'Executing…' : justExecuted ? 'Executed' : 'Approve & Execute'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Inspection Pane */}
                <div className="flex min-w-0 flex-col bg-[#0B0D10]/70">
                  <div
                    role="tablist"
                    aria-label="Query output tabs"
                    className="flex items-center gap-1 overflow-x-auto border-b border-white/[0.08] px-5 pt-3"
                  >
                    {[
                      { id: 'results' as const, label: 'Results' },
                      { id: 'activity' as const, label: 'Activity (SSE)' },
                      { id: 'validation' as const, label: 'Validation (AST)' },
                    ].map((tab) => {
                      const active = inspectorTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          id={`workspace-tab-${tab.id}`}
                          aria-selected={active}
                          type="button"
                          onClick={() => setInspectorTab(tab.id)}
                          className={`relative shrink-0 px-3 pb-2.5 pt-1 text-[12px] transition-colors cursor-pointer ${
                            active ? 'text-[#F5F6F7]' : 'text-[#737982] hover:text-[#A0A4AA]'
                          }`}
                        >
                          {tab.label}
                          {active && (
                            <motion.span
                              layoutId="workspace-tab-underline"
                              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F5F6F7]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    {inspectorTab === 'results' && (
                      <div className="flex flex-1 flex-col">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[380px] text-left text-[12.5px]">
                            <thead>
                              <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-[0.06em] text-[#737982]">
                                <th className="py-2.5 pr-3 font-medium">#</th>
                                {scenario.columns.map((col, idx) => {
                                  const isSorted = sortState?.key === col.key;
                                  const SortIcon = isSorted
                                    ? sortState.dir === 'asc'
                                      ? ArrowUp
                                      : ArrowDown
                                    : ArrowUpDown;
                                  return (
                                    <th
                                      key={col.key}
                                      className={`py-2.5 font-medium ${
                                        idx < scenario.columns.length - 1 ? 'pr-3' : ''
                                      } ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => handleSort(col.key)}
                                        className={`inline-flex items-center gap-1 uppercase transition-colors hover:text-[#E5E7EB] cursor-pointer ${
                                          col.align === 'right' ? 'flex-row-reverse' : ''
                                        } ${isSorted ? 'text-[#F5F6F7]' : ''}`}
                                      >
                                        <span>{col.label}</span>
                                        <SortIcon className="h-2.5 w-2.5 opacity-70" />
                                      </button>
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody
                              className={`divide-y divide-white/[0.05] font-mono tabular-nums transition-opacity duration-200 ${
                                executing ? 'opacity-50' : 'opacity-100'
                              }`}
                            >
                              {sortedRows.map((row, rowIdx) => (
                                <tr
                                  key={`${activeTab}-${String(row.rank)}`}
                                  className="transition-colors hover:bg-white/[0.025]"
                                >
                                  <td className="py-2.5 pr-3 text-[#737982]">{rowIdx + 1}</td>
                                  {scenario.columns.map((col, colIdx) => (
                                    <td
                                      key={col.key}
                                      className={`py-2.5 ${
                                        colIdx < scenario.columns.length - 1 ? 'pr-3' : ''
                                      } ${col.align === 'right' ? 'text-right' : 'font-sans text-[#E5E7EB]'} ${
                                        colIdx === 1
                                          ? 'text-[#A0A4AA]'
                                          : colIdx === 2
                                            ? 'text-[#D0D4DA]'
                                            : colIdx === 3
                                              ? 'text-[#9CA3AF]'
                                              : ''
                                      }`}
                                    >
                                      {formatCell(row[col.key], col)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5 text-[11px] text-[#737982]">
                          <span className="inline-flex items-center gap-2">
                            <span>{scenario.rowCapLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[#A0A4AA]">
                              <Clock className="h-3 w-3" />
                              {execLatency}
                            </span>
                            <span aria-hidden="true" className="hidden sm:inline">
                              ·
                            </span>
                            <span className="hidden sm:inline">Read-only snapshot</span>
                          </span>
                          <button
                            type="button"
                            onClick={handleExport}
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#14171B] px-2.5 py-1 text-[11px] text-[#D0D4DA] transition-colors hover:border-white/[0.22] hover:text-white cursor-pointer"
                          >
                            {exported ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}
                            <span>{exported ? 'CSV Ready' : 'Export CSV'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {inspectorTab === 'activity' && (
                      <div className="space-y-2.5 font-mono text-[11.5px]">
                        {[
                          {
                            time: '12:04:01.08',
                            event: 'schema.loaded',
                            detail: `${dialectInfo.label} · ${scenario.rowCountLabel}`,
                          },
                          {
                            time: '12:04:01.64',
                            event: 'sql.generated',
                            detail: 'Dialect synthesis complete',
                          },
                          {
                            time: '12:04:01.71',
                            event: 'ast.validated',
                            detail: 'SELECT only · 0 mutations',
                          },
                          {
                            time: '12:04:04.22',
                            event: 'approval.granted',
                            detail: 'Explicit user confirmation',
                          },
                          {
                            time: '12:04:04.26',
                            event: 'query.completed',
                            detail: `${scenario.totalRowsLabel} · ${execLatency}`,
                          },
                        ].map((item) => (
                          <div
                            key={item.event}
                            className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#14171B]/80 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-[#F5F6F7]">{item.event}</p>
                              <p className="mt-0.5 font-sans text-[11px] text-[#737982]">
                                {item.detail}
                              </p>
                            </div>
                            <span className="shrink-0 text-[10.5px] text-[#737982] tabular-nums">
                              {item.time}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {inspectorTab === 'validation' && (
                      <div className="space-y-2.5 text-[12.5px]">
                        <div className="rounded-lg border border-white/[0.08] bg-[#14171B] p-3.5">
                          <p className="text-[11px] uppercase tracking-[0.06em] text-[#737982]">
                            Deterministic AST Parser
                          </p>
                          <p className="mt-1 font-mono text-[#F5F6F7]">Statement: SELECT</p>
                          <p className="mt-0.5 font-mono text-[11.5px] text-[#A0A4AA]">
                            Dialect: {dialectInfo.label} · Target: {scenario.table}
                          </p>
                        </div>
                        {[
                          { label: 'DDL / DML mutations', value: 'Blocked' },
                          { label: 'Multi-statement injection', value: 'None detected' },
                          {
                            label: 'Explicit row bound',
                            value:
                              dialect === 'oracle'
                                ? scenario.rowBoundOracle
                                : scenario.rowBoundPostgres,
                          },
                          { label: 'Execution gate', value: 'Approval required' },
                        ].map((rule) => (
                          <div
                            key={rule.label}
                            className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5"
                          >
                            <span className="text-[#A0A4AA]">{rule.label}</span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-[#F5F6F7]">
                              <Check className="h-3 w-3 text-emerald-400" />
                              {rule.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
