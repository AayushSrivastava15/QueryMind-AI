import { useState } from 'react';
import { motion } from 'motion/react';
import {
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

const SIDEBAR_ITEMS = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'sql', label: 'SQL Workspace', icon: FileCode2 },
  { id: 'connections', label: 'Connections', icon: Database },
  { id: 'history', label: 'History', icon: History },
  { id: 'saved', label: 'Saved Queries', icon: CheckCircle2 },
];

const SCHEMA_TABLES = [
  { name: 'employees', rows: '14,820', columns: ['id', 'department', 'salary', 'hired_at'] },
  { name: 'departments', rows: '12', columns: ['id', 'name', 'cost_center'] },
  { name: 'payroll_runs', rows: '196', columns: ['run_id', 'period', 'status'] },
];

const QUERY_RESULTS = [
  { rank: 1, department: 'Engineering', headcount: 248, salary: '28,450,000', avgSalary: '114,718' },
  { rank: 2, department: 'Product', headcount: 142, salary: '18,720,000', avgSalary: '131,831' },
  { rank: 3, department: 'Sales', headcount: 118, salary: '12,660,000', avgSalary: '107,288' },
  { rank: 4, department: 'Marketing', headcount: 84, salary: '9,180,000', avgSalary: '109,286' },
  { rank: 5, department: 'Finance', headcount: 68, salary: '7,960,000', avgSalary: '117,059' },
  { rank: 6, department: 'Operations', headcount: 74, salary: '6,420,000', avgSalary: '86,757' },
  { rank: 7, department: 'Security', headcount: 42, salary: '5,890,000', avgSalary: '140,238' },
  { rank: 8, department: 'Design', headcount: 39, salary: '4,680,000', avgSalary: '120,000' },
];

const SQL_BY_DIALECT: Record<
  DialectKey,
  { label: string; connection: string; lines: string[]; plain: string; activeLine: number }
> = {
  oracle: {
    label: 'Oracle',
    connection: 'Oracle (Prod)',
    activeLine: 7,
    plain:
      'SELECT department,\n       COUNT(*) AS headcount,\n       SUM(salary) AS total_salary,\n       ROUND(AVG(salary)) AS avg_salary\nFROM employees\nGROUP BY department\nORDER BY total_salary DESC\nFETCH FIRST 10 ROWS ONLY;',
    lines: [
      'SELECT department,',
      '       COUNT(*) AS headcount,',
      '       SUM(salary) AS total_salary,',
      '       ROUND(AVG(salary)) AS avg_salary',
      'FROM employees',
      'GROUP BY department',
      'ORDER BY total_salary DESC',
      'FETCH FIRST 10 ROWS ONLY;',
    ],
  },
  postgres: {
    label: 'PostgreSQL',
    connection: 'PostgreSQL (Analytics)',
    activeLine: 7,
    plain:
      'SELECT department,\n       COUNT(*) AS headcount,\n       SUM(salary) AS total_salary,\n       ROUND(AVG(salary)) AS avg_salary\nFROM employees\nGROUP BY department\nORDER BY total_salary DESC\nLIMIT 10;',
    lines: [
      'SELECT department,',
      '       COUNT(*) AS headcount,',
      '       SUM(salary) AS total_salary,',
      '       ROUND(AVG(salary)) AS avg_salary',
      'FROM employees',
      'GROUP BY department',
      'ORDER BY total_salary DESC',
      'LIMIT 10;',
    ],
  },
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
  'salary',
  'total_salary',
  'headcount',
  'avg_salary',
  'employees',
]);

function renderHighlightedSql(line: string) {
  const tokens = line.split(/(\s+|,|\(|\)|;|\*)/);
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

export function WorkspacePreview() {
  const [sidebarActive, setSidebarActive] = useState('chat');
  const [activeTab, setActiveTab] = useState('chat');
  const [dialect, setDialect] = useState<DialectKey>('oracle');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('results');
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [execLatency, setExecLatency] = useState('38ms');
  const [expandedTable, setExpandedTable] = useState('employees');

  const currentSql = SQL_BY_DIALECT[dialect];

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentSql.plain).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleExport = () => {
    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
  };

  const handleExecute = () => {
    setExecuting(true);
    window.setTimeout(() => {
      setExecLatency(dialect === 'oracle' ? '38ms' : '29ms');
      setExecuting(false);
    }, 550);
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
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-white/[0.16]" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/[0.12]" />
              </div>
              <span className="truncate font-mono text-[11.5px] text-[#C8CFD8]">
                QueryMind AI â€” prod-cluster-01
              </span>
            </div>

            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10.5px] text-[#A0A4AA]">
                <Lock className="h-2.5 w-2.5 text-emerald-400" />
                <span>TLS 1.3 Â· Read-Only</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#14171B] px-2 py-0.5 font-mono text-[10.5px] text-[#A0A4AA]">
                <Search className="h-2.5 w-2.5" />
                <span>âŒ˜K</span>
              </span>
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
                      onClick={() => setSidebarActive(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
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
                    return (
                      <div key={table.name}>
                        <button
                          type="button"
                          onClick={() => setExpandedTable(isOpen ? '' : table.name)}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[12px] text-[#C8CFD8] transition-colors hover:bg-white/[0.04]"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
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
                          <div className="ml-6 mt-0.5 space-y-0.5 border-l border-white/[0.07] pl-2.5 pb-1">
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
                  {[
                    { id: 'chat', label: 'Chat' },
                    { id: 'sales', label: 'sales_analysis.sql' },
                    { id: 'employee', label: 'employee_report.sql' },
                  ].map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`shrink-0 rounded-md px-3 py-1.5 text-[12px] transition-colors ${
                          isActive
                            ? 'border border-white/[0.1] bg-[#1A1D22] text-[#F5F6F7]'
                            : 'text-[#737982] hover:bg-white/[0.04] hover:text-[#A0A4AA]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                  <span
                    className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#737982]"
                    aria-hidden="true"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="workspace-dialect-toggle"
                    onClick={toggleDialect}
                    title="Click to switch database dialect"
                    className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#14171B] px-3 py-1 text-[12px] text-[#E5E7EB] transition-colors hover:border-white/[0.24]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span>{currentSql.connection}</span>
                  </button>
                  <button
                    type="button"
                    id="workspace-run-btn"
                    onClick={handleExecute}
                    aria-label="Run query"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.12] bg-[#1A1D22] text-[#F5F6F7] transition-colors hover:bg-white/[0.14]"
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
                      Show top 10 departments by total salary with headcount and average salary.
                    </div>
                  </div>

                  {/* AI Assistant Summary */}
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-[#171B22] text-[#DCE6FF]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-[#A0A4AA]">
                      <p>
                        Generated a read-only aggregation on{' '}
                        <span className="font-mono text-[#D8DEE9]">employees</span> using{' '}
                        <span className="text-[#F5F6F7]">{currentSql.label}</span> syntax with an
                        explicit 10-row cap. Ready for AST verification and approval.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0D10]">
                    <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#14171B]/90 px-4 py-2.5 text-[11.5px] text-[#A0A4AA]">
                      <span className="inline-flex items-center gap-2">
                        <Terminal className="h-3.5 w-3.5 text-[#737982]" />
                        <span>Generated SQL ({currentSql.label})</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[#A0A4AA] transition-colors hover:bg-white/[0.06] hover:text-[#F5F6F7]"
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <div className="flex-1 overflow-x-auto px-3 py-4 font-mono text-[13px] leading-7">
                      {currentSql.lines.map((line, i) => {
                        const isActiveLine = i === currentSql.activeLine;
                        return (
                          <div
                            key={`${dialect}-${i}`}
                            className={`flex gap-4 whitespace-pre rounded px-2 ${
                              isActiveLine ? 'border-l-2 border-[#DCE6FF]/60 bg-white/[0.035]' : 'border-l-2 border-transparent'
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
                        <span>AST Validated Â· Read-only SELECT</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleExecute}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F6F7] px-3.5 py-1.5 text-[11.5px] font-medium text-[#08090B] transition-colors hover:bg-white"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>{executing ? 'Executingâ€¦' : 'Approve & Execute'}</span>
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
                          className={`relative shrink-0 px-3 pb-2.5 pt-1 text-[12px] transition-colors ${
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
                                <th className="py-2.5 pr-3 font-medium">department</th>
                                <th className="py-2.5 pr-3 text-right font-medium">headcount</th>
                                <th className="py-2.5 pr-3 text-right font-medium">total_salary</th>
                                <th className="py-2.5 text-right font-medium">avg_salary</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                              {QUERY_RESULTS.map((row) => (
                                <tr key={row.rank} className="transition-colors hover:bg-white/[0.025]">
                                  <td className="py-2.5 pr-3 text-[#737982]">{row.rank}</td>
                                  <td className="py-2.5 pr-3 font-sans text-[#E5E7EB]">
                                    {row.department}
                                  </td>
                                  <td className="py-2.5 pr-3 text-right text-[#A0A4AA]">
                                    {row.headcount}
                                  </td>
                                  <td className="py-2.5 pr-3 text-right text-[#D0D4DA]">
                                    {row.salary}
                                  </td>
                                  <td className="py-2.5 text-right text-[#9CA3AF]">
                                    {row.avgSalary}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5 text-[11px] text-[#737982]">
                          <span className="inline-flex items-center gap-2">
                            <span>Showing 8 of 10 rows</span>
                            <span aria-hidden="true">Â·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[#A0A4AA]">
                              <Clock className="h-3 w-3" />
                              {execLatency}
                            </span>
                            <span aria-hidden="true" className="hidden sm:inline">
                              Â·
                            </span>
                            <span className="hidden sm:inline">Read-only snapshot</span>
                          </span>
                          <button
                            type="button"
                            onClick={handleExport}
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#14171B] px-2.5 py-1 text-[11px] text-[#D0D4DA] transition-colors hover:border-white/[0.22] hover:text-white"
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
                          { time: '12:04:01.08', event: 'schema.loaded', detail: `${currentSql.label} Â· 14 tables` },
                          { time: '12:04:01.64', event: 'sql.generated', detail: 'Dialect synthesis complete' },
                          { time: '12:04:01.71', event: 'ast.validated', detail: 'SELECT only Â· 0 mutations' },
                          { time: '12:04:04.22', event: 'approval.granted', detail: 'Explicit user confirmation' },
                          { time: '12:04:04.26', event: 'query.completed', detail: `10 rows Â· ${execLatency}` },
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
                            Dialect: {currentSql.label} Â· Target: employees
                          </p>
                        </div>
                        {[
                          { label: 'DDL / DML mutations', value: 'Blocked' },
                          { label: 'Multi-statement injection', value: 'None detected' },
                          {
                            label: 'Explicit row bound',
                            value: dialect === 'oracle' ? 'FETCH FIRST 10' : 'LIMIT 10',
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
