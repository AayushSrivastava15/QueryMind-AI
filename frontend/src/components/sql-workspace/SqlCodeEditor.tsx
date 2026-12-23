import { useEffect, useMemo, useRef } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { PostgreSQL, StandardSQL, sql, type SQLConfig } from "@codemirror/lang-sql";
import { bracketMatching, HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { DatabaseEngine, SchemaGraph } from "../../types/api";

const qmEditorTheme = EditorView.theme({
  "&": {
    height: "100%",
    backgroundColor: "var(--qm-code-bg)",
    color: "var(--qm-text)",
    fontSize: "13px",
    fontFamily: "var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)",
  },
  ".cm-scroller": {
    overflow: "auto",
    lineHeight: "1.55",
  },
  ".cm-content": {
    padding: "10px 0",
    caretColor: "var(--qm-accent)",
  },
  ".cm-gutters": {
    backgroundColor: "var(--qm-code-header)",
    color: "var(--qm-text-muted)",
    borderRight: "1px solid var(--qm-border)",
    minWidth: "40px",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "var(--qm-accent-soft)",
    color: "var(--qm-text)",
    fontWeight: "600",
  },
  ".cm-activeLine": {
    backgroundColor: "color-mix(in srgb, var(--qm-accent-soft) 55%, transparent)",
  },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": {
    backgroundColor: "color-mix(in srgb, var(--qm-accent) 28%, transparent)",
  },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "var(--qm-accent)",
    borderLeftWidth: "2px",
  },
  ".cm-tooltip": {
    backgroundColor: "var(--qm-surface-elevated)",
    border: "1px solid var(--qm-border-strong)",
    color: "var(--qm-text)",
    borderRadius: "8px",
    boxShadow: "var(--qm-shadow-md)",
    overflow: "hidden",
  },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
    backgroundColor: "var(--qm-accent-soft)",
    color: "var(--qm-text)",
  },
  ".cm-panels": {
    backgroundColor: "var(--qm-surface-elevated)",
    color: "var(--qm-text)",
    borderBottom: "1px solid var(--qm-border)",
  },
  ".cm-search input, .cm-search button": {
    borderRadius: "6px",
  },
  ".cm-placeholder": {
    color: "var(--qm-text-muted)",
  },
});

const qmHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--qm-code-keyword)", fontWeight: "600" },
  { tag: [tags.function(tags.variableName), tags.standard(tags.name)], color: "var(--qm-code-fn)" },
  { tag: tags.string, color: "var(--qm-code-string)" },
  { tag: tags.number, color: "var(--qm-code-number)" },
  { tag: tags.comment, color: "var(--qm-code-comment)", fontStyle: "italic" },
  { tag: tags.operator, color: "var(--qm-text-secondary)" },
  { tag: tags.typeName, color: "var(--qm-accent)" },
]);

function buildSqlSchemaConfig(engine: DatabaseEngine, schema: SchemaGraph | null): SQLConfig {
  const schemaMap: Record<string, string[]> = {};
  if (schema?.tables) {
    for (const table of schema.tables) {
      const cols = table.columns.map((c) => c.name);
      schemaMap[table.tableName] = cols;
      if (table.schemaName) {
        schemaMap[`${table.schemaName}.${table.tableName}`] = cols;
      }
    }
  }
  return {
    dialect: engine === "POSTGRESQL" ? PostgreSQL : StandardSQL,
    schema: schemaMap,
    upperCaseKeywords: true,
  };
}

export interface SqlCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  engine: DatabaseEngine;
  schema: SchemaGraph | null;
  onRunShortcut?: () => void;
  onFormatShortcut?: () => void;
  placeholder?: string;
  readOnly?: boolean;
}

/**
 * CodeMirror 6 SQL editor with schema-aware autocomplete, dialect highlighting,
 * line numbers, search/replace, undo history, and QueryMind theme support.
 */
export function SqlCodeEditor({
  value,
  onChange,
  engine,
  schema,
  onRunShortcut,
  onFormatShortcut,
  placeholder = "Write SQL here… (Ctrl+Enter to run, Ctrl+Space for autocomplete)",
  readOnly = false,
}: SqlCodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const sqlCompartment = useRef(new Compartment());
  const readOnlyCompartment = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRunShortcut);
  const onFormatRef = useRef(onFormatShortcut);
  const lastEmittedRef = useRef(value);

  onChangeRef.current = onChange;
  onRunRef.current = onRunShortcut;
  onFormatRef.current = onFormatShortcut;

  const sqlConfig = useMemo(() => buildSqlSchemaConfig(engine, schema), [engine, schema]);

  useEffect(() => {
    if (!hostRef.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        drawSelection(),
        history(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({ activateOnTyping: true }),
        highlightSelectionMatches(),
        search({ top: true }),
        syntaxHighlighting(qmHighlightStyle),
        qmEditorTheme,
        cmPlaceholder(placeholder),
        sqlCompartment.current.of(sql(sqlConfig)),
        readOnlyCompartment.current.of(EditorState.readOnly.of(readOnly)),
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              onRunRef.current?.();
              return true;
            },
          },
          {
            key: "Mod-Shift-f",
            run: () => {
              onFormatRef.current?.();
              return true;
            },
          },
          indentWithTab,
          ...closeBracketsKeymap,
          ...completionKeymap,
          ...searchKeymap,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const next = update.state.doc.toString();
            lastEmittedRef.current = next;
            onChangeRef.current(next);
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; value/schema/readonly updates are synced incrementally below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external document changes (e.g., tab switch, Format, Open from AI Chat)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (value === lastEmittedRef.current && value === view.state.doc.toString()) return;
    const currentDoc = view.state.doc.toString();
    if (value !== currentDoc) {
      lastEmittedRef.current = value;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  // Reconfigure dialect & schema autocomplete without resetting editor cursor/history
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: sqlCompartment.current.reconfigure(sql(sqlConfig)),
    });
  }, [sqlConfig]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompartment.current.reconfigure(EditorState.readOnly.of(readOnly)),
    });
  }, [readOnly]);

  return (
    <div
      ref={hostRef}
      className="h-full w-full overflow-hidden bg-[var(--qm-code-bg)]"
      aria-label="SQL Query Editor"
    />
  );
}
