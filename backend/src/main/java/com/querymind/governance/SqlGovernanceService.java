package com.querymind.governance;

import com.querymind.common.config.AppProperties;
import com.querymind.connection.DatabaseEngine;
import com.querymind.schema.SchemaGraph;
import com.querymind.schema.TableMetadata;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import net.sf.jsqlparser.JSQLParserException;
import net.sf.jsqlparser.expression.BinaryExpression;
import net.sf.jsqlparser.expression.DoubleValue;
import net.sf.jsqlparser.expression.Expression;
import net.sf.jsqlparser.expression.ExpressionVisitorAdapter;
import net.sf.jsqlparser.expression.Function;
import net.sf.jsqlparser.expression.LongValue;
import net.sf.jsqlparser.expression.StringValue;
import net.sf.jsqlparser.expression.operators.conditional.AndExpression;
import net.sf.jsqlparser.expression.operators.conditional.OrExpression;
import net.sf.jsqlparser.expression.operators.relational.EqualsTo;
import net.sf.jsqlparser.expression.operators.relational.GreaterThan;
import net.sf.jsqlparser.expression.operators.relational.GreaterThanEquals;
import net.sf.jsqlparser.expression.operators.relational.MinorThan;
import net.sf.jsqlparser.expression.operators.relational.MinorThanEquals;
import net.sf.jsqlparser.expression.operators.relational.NotEqualsTo;
import net.sf.jsqlparser.parser.CCJSqlParserUtil;
import net.sf.jsqlparser.schema.Table;
import net.sf.jsqlparser.statement.Statement;
import net.sf.jsqlparser.statement.Statements;
import net.sf.jsqlparser.statement.delete.Delete;
import net.sf.jsqlparser.statement.insert.Insert;
import net.sf.jsqlparser.statement.select.Join;
import net.sf.jsqlparser.statement.select.ParenthesedSelect;
import net.sf.jsqlparser.statement.select.PlainSelect;
import net.sf.jsqlparser.statement.select.Select;
import net.sf.jsqlparser.statement.select.SelectItem;
import net.sf.jsqlparser.statement.select.SetOperationList;
import net.sf.jsqlparser.statement.select.WithItem;
import net.sf.jsqlparser.statement.update.Update;
import net.sf.jsqlparser.statement.update.UpdateSet;
import net.sf.jsqlparser.util.TablesNamesFinder;
import org.springframework.stereotype.Service;

/**
 * Deterministic SQL AST parser (C11) and zero-AI security policy engine (C12) (ADR-003).
 */
@Service
public class SqlGovernanceService {

    private static final Set<String> PROHIBITED_LEADING_KEYWORDS = Set.of(
            "CREATE", "ALTER", "DROP", "TRUNCATE", "MERGE", "GRANT", "REVOKE",
            "BEGIN", "DECLARE", "DO", "CALL", "EXEC", "EXECUTE", "COPY",
            "LOCK", "SET", "RESET", "SHOW", "VACUUM", "ANALYZE", "EXPLAIN",
            "COMMENT", "RENAME", "AUDIT", "NOAUDIT", "PURGE", "FLASHBACK"
    );

    private static final Set<String> DANGEROUS_FUNCTIONS_AND_PACKAGES = Set.of(
            "PG_SLEEP", "PG_READ_FILE", "PG_READ_BINARY_FILE", "PG_LS_DIR", "PG_STAT_FILE",
            "PG_EXECUTE_SERVER_PROGRAM", "LO_IMPORT", "LO_EXPORT", "DBLINK", "DBLINK_EXEC",
            "DBLINK_CONNECT", "DBLINK_OPEN", "PG_TERMINATE_BACKEND", "PG_CANCEL_BACKEND",
            "PG_RELOAD_CONF", "PG_ROTATE_LOGFILE", "QUERY_TO_XML", "DATABASE_TO_XML",
            "UTL_HTTP", "UTL_FILE", "UTL_TCP", "UTL_SMTP", "UTL_INADDR", "UTL_URL",
            "DBMS_SQL", "DBMS_LOCK", "DBMS_SESSION", "DBMS_PIPE", "DBMS_SCHEDULER",
            "DBMS_JOB", "DBMS_LDAP", "DBMS_XMLGEN", "DBMS_METADATA", "DBMS_SYSTEM",
            "DBMS_BACKUP_RESTORE", "HTTPURITYPE", "XDBURITYPE", "DBURITYPE"
    );

    private static final Set<String> PROHIBITED_SYSTEM_CATALOGS = Set.of(
            "PG_SHADOW", "PG_AUTHID", "PG_ROLES", "PG_USER", "PG_STAT_ACTIVITY",
            "PG_SETTINGS", "PG_FILE_SETTINGS", "PG_HBA_FILE_RULES",
            "DBA_USERS", "DBA_ROLE_PRIVS", "DBA_SYS_PRIVS", "DBA_TAB_PRIVS",
            "ALL_USERS", "USER$", "LINK$", "V$SESSION", "V$PARAMETER", "V$INSTANCE"
    );

    private static final Pattern WRITABLE_CTE_KEYWORD =
            Pattern.compile("\\b(INSERT\\s+INTO|UPDATE\\s+[A-Za-z0-9_.\"]+|DELETE\\s+FROM|MERGE\\s+INTO)\\b",
                    Pattern.CASE_INSENSITIVE);

    private final AppProperties appProperties;

    public SqlGovernanceService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public SqlGovernanceResult evaluate(String rawSql, DatabaseEngine dialect, SchemaGraph schemaGraph) {
        SqlDialectLexer.LexResult lex = SqlDialectLexer.scanAndNormalize(rawSql, dialect);
        if (lex.rejected()) {
            return SqlGovernanceResult.deny(SqlOperationType.UNKNOWN, lex.violationCode(), lex.violationMessage(), List.of());
        }

        if (lex.firstTopLevelKeyword() != null && PROHIBITED_LEADING_KEYWORDS.contains(lex.firstTopLevelKeyword())) {
            return SqlGovernanceResult.deny(
                    SqlOperationType.PROHIBITED,
                    "PROHIBITED_STATEMENT_TYPE",
                    "DDL, administrative, and procedural SQL statements (" + lex.firstTopLevelKeyword() + ") are blocked in Web MVP.",
                    List.of()
            );
        }

        Statements parsedStatements;
        try {
            parsedStatements = CCJSqlParserUtil.parseStatements(lex.parserNormalizedSql());
        } catch (JSQLParserException | RuntimeException ex) {
            return SqlGovernanceResult.deny(
                    SqlOperationType.UNKNOWN,
                    "SQL_PARSE_ERROR",
                    "SQL failed deterministic AST parsing and was rejected fail-closed.",
                    List.of()
            );
        }

        if (parsedStatements == null || parsedStatements.size() != 1) {
            return SqlGovernanceResult.deny(
                    SqlOperationType.PROHIBITED,
                    "MULTI_STATEMENT_PROHIBITED",
                    "Exactly one SQL statement is permitted per request.",
                    List.of()
            );
        }

        Statement stmt = parsedStatements.get(0);
        SqlOperationType opType = classifyOperation(stmt);
        if (opType == SqlOperationType.PROHIBITED) {
            return SqlGovernanceResult.deny(
                    SqlOperationType.PROHIBITED,
                    "PROHIBITED_STATEMENT_TYPE",
                    "Only SELECT, INSERT, UPDATE, and DELETE statements are permitted in Web MVP.",
                    List.of()
            );
        }

        AstPolicyInspection inspection = inspectAst(stmt);
        if (inspection.violationCode != null) {
            return SqlGovernanceResult.deny(
                    opType,
                    inspection.violationCode,
                    inspection.violationMessage,
                    new ArrayList<>(inspection.referencedTables)
            );
        }

        List<String> referencedTables = filterOutDual(inspection.referencedTables);
        List<String> warnings = new ArrayList<>();

        // Validate referenced tables against introspected SchemaGraph when available
        if (schemaGraph != null && !schemaGraph.tables().isEmpty()) {
            Set<String> knownTables = collectKnownTableNames(schemaGraph);
            for (String ref : referencedTables) {
                String bare = bareTableName(ref).toUpperCase(Locale.ROOT);
                if (!knownTables.contains(bare)) {
                    warnings.add("Referenced object '" + ref + "' was not found in the cached schema snapshot.");
                }
            }
        }

        int rowCap = 0;
        PolicyDecisionType decision;
        String summary;

        switch (opType) {
            case SELECT -> {
                rowCap = appProperties.governance().defaultSelectRowLimit();
                if (!inspection.hasTopLevelRowLimit) {
                    warnings.add("Read query will execute with default safety cap of " + rowCap + " rows.");
                }
                decision = warnings.stream().anyMatch(w -> w.contains("not found in the cached schema"))
                        ? PolicyDecisionType.ALLOW_WITH_WARNING
                        : PolicyDecisionType.ALLOW;
                summary = "Read-only SELECT verified by AST governance.";
            }
            case INSERT -> {
                warnings.add("INSERT writes new rows and requires explicit human approval before execution.");
                decision = PolicyDecisionType.ALLOW_WITH_WARNING;
                summary = "INSERT validated; explicit human approval is required.";
            }
            case UPDATE, DELETE -> {
                Expression where = opType == SqlOperationType.UPDATE
                        ? ((Update) stmt).getWhere()
                        : ((Delete) stmt).getWhere();
                if (where == null) {
                    return SqlGovernanceResult.deny(
                            opType,
                            "MISSING_WHERE_CLAUSE",
                            "Unbounded " + opType + " without a WHERE clause is blocked by QueryMind governance policy.",
                            referencedTables
                    );
                }
                if (isTautologicalPredicate(where)) {
                    return SqlGovernanceResult.deny(
                            opType,
                            "TAUTOLOGICAL_WHERE_CLAUSE",
                            opType + " contains an always-true tautological WHERE predicate and was blocked.",
                            referencedTables
                    );
                }
                warnings.add(opType + " modifies existing rows and requires explicit human approval before execution.");
                decision = PolicyDecisionType.ALLOW_WITH_WARNING;
                summary = "Scoped " + opType + " validated; explicit human approval is required.";
            }
            default -> {
                return SqlGovernanceResult.deny(opType, "PROHIBITED_STATEMENT_TYPE", "Unsupported SQL operation.", referencedTables);
            }
        }

        String canonicalSql = lex.trimmedCanonicalSql();
        String astHash = computeAstHash(dialect, canonicalSql);

        return new SqlGovernanceResult(
                true,
                decision,
                opType,
                canonicalSql,
                astHash,
                null,
                summary,
                warnings,
                referencedTables,
                rowCap
        );
    }

    private SqlOperationType classifyOperation(Statement stmt) {
        if (stmt instanceof Select) {
            return SqlOperationType.SELECT;
        }
        if (stmt instanceof Insert) {
            return SqlOperationType.INSERT;
        }
        if (stmt instanceof Update) {
            return SqlOperationType.UPDATE;
        }
        if (stmt instanceof Delete) {
            return SqlOperationType.DELETE;
        }
        return SqlOperationType.PROHIBITED;
    }

    private AstPolicyInspection inspectAst(Statement stmt) {
        AstPolicyInspection state = new AstPolicyInspection();

        // Inspect CTEs and statement structure recursively BEFORE TablesNamesFinder
        // so writable CTEs (e.g. ParenthesedDelete inside WithItem) are rejected cleanly.
        if (stmt instanceof Select select) {
            inspectSelect(select, state, true);
        } else if (stmt instanceof Insert insert) {
            inspectWithItems(insert.getWithItemsList(), state);
            inspectTableNode(insert.getTable(), state);
            if (insert.getSelect() != null) {
                inspectSelect(insert.getSelect(), state, false);
            }
        } else if (stmt instanceof Update update) {
            inspectWithItems(update.getWithItemsList(), state);
            inspectTableNode(update.getTable(), state);
            if (update.getUpdateSets() != null) {
                for (UpdateSet set : update.getUpdateSets()) {
                    if (set.getValues() != null) {
                        for (Expression expr : set.getValues()) {
                            inspectExpression(expr, state);
                        }
                    }
                }
            }
            inspectJoins(update.getStartJoins(), state);
            inspectJoins(update.getJoins(), state);
            if (update.getFromItem() instanceof Table fromTable) {
                inspectTableNode(fromTable, state);
            } else if (update.getFromItem() instanceof Select subSelect) {
                inspectSelect(subSelect, state, false);
            }
            inspectExpression(update.getWhere(), state);
        } else if (stmt instanceof Delete delete) {
            inspectWithItems(delete.getWithItemsList(), state);
            inspectTableNode(delete.getTable(), state);
            inspectJoins(delete.getJoins(), state);
            inspectExpression(delete.getWhere(), state);
        }

        if (state.violationCode != null) {
            return state;
        }

        // Cross-check all tables discovered by TablesNamesFinder against prohibited system catalogs
        Set<String> rawTables = new TablesNamesFinder().getTables(stmt);
        if (rawTables != null) {
            for (String tbl : rawTables) {
                String clean = unquoteIdentifier(tbl);
                if (!state.cteAliases.contains(clean.toUpperCase(Locale.ROOT))) {
                    checkCatalogAndRecordTable(clean, state);
                }
            }
        }

        return state;
    }

    private void inspectWithItems(List<WithItem<?>> withItems, AstPolicyInspection state) {
        if (withItems == null) {
            return;
        }
        for (WithItem<?> item : withItems) {
            if (state.violationCode != null) {
                return;
            }
            if (item.getAlias() != null && item.getAlias().getName() != null) {
                state.cteAliases.add(unquoteIdentifier(item.getAlias().getName()).toUpperCase(Locale.ROOT));
            }
            // Detect writable CTEs (e.g. ParenthesedInsert/Update/Delete or DML keywords inside WITH)
            String itemSql = item.toString();
            if (WRITABLE_CTE_KEYWORD.matcher(itemSql).find()) {
                state.fail("WRITABLE_CTE_PROHIBITED", "Data-modifying CTEs (INSERT/UPDATE/DELETE/MERGE inside WITH) are prohibited.");
                return;
            }
            try {
                Select innerSelect = item.getSelect();
                if (innerSelect != null) {
                    inspectSelect(innerSelect, state, false);
                }
            } catch (ClassCastException ex) {
                state.fail("WRITABLE_CTE_PROHIBITED", "Non-SELECT CTE bodies are prohibited.");
                return;
            }
        }
    }

    private void inspectSelect(Select select, AstPolicyInspection state, boolean topLevel) {
        if (select == null || state.violationCode != null) {
            return;
        }
        inspectWithItems(select.getWithItemsList(), state);

        if (select instanceof ParenthesedSelect ps) {
            if (ps.getForMode() != null) {
                state.fail("LOCKING_CLAUSE_PROHIBITED", "Row-locking SELECT clauses (FOR UPDATE / FOR SHARE) are prohibited.");
                return;
            }
            inspectSelect(ps.getSelect(), state, topLevel);
            return;
        }

        if (select instanceof SetOperationList setList) {
            if (topLevel && (setList.getLimit() != null || setList.getFetch() != null)) {
                state.hasTopLevelRowLimit = true;
            }
            if (setList.getSelects() != null) {
                for (Select child : setList.getSelects()) {
                    inspectSelect(child, state, false);
                }
            }
            return;
        }

        if (select instanceof PlainSelect plain) {
            if (plain.getIntoTables() != null && !plain.getIntoTables().isEmpty()) {
                state.fail("SELECT_INTO_PROHIBITED", "SELECT INTO table-creation/assignment statements are prohibited.");
                return;
            }
            if (plain.getForMode() != null) {
                state.fail("LOCKING_CLAUSE_PROHIBITED", "Row-locking SELECT clauses (FOR UPDATE / FOR SHARE) are prohibited.");
                return;
            }
            if (topLevel && (plain.getLimit() != null || plain.getFetch() != null || hasRowNumBound(plain.getWhere()))) {
                state.hasTopLevelRowLimit = true;
            }

            if (plain.getFromItem() instanceof Table table) {
                inspectTableNode(table, state);
            } else if (plain.getFromItem() instanceof Select sub) {
                inspectSelect(sub, state, false);
            }

            inspectJoins(plain.getJoins(), state);

            if (plain.getSelectItems() != null) {
                for (SelectItem<?> item : plain.getSelectItems()) {
                    inspectExpression(item.getExpression(), state);
                }
            }
            inspectExpression(plain.getWhere(), state);
            inspectExpression(plain.getHaving(), state);
            if (plain.getGroupBy() != null && plain.getGroupBy().getGroupByExpressionList() != null) {
                for (Object exprObj : plain.getGroupBy().getGroupByExpressionList()) {
                    if (exprObj instanceof Expression expr) {
                        inspectExpression(expr, state);
                    }
                }
            }
        }
    }

    private void inspectJoins(List<Join> joins, AstPolicyInspection state) {
        if (joins == null || state.violationCode != null) {
            return;
        }
        for (Join join : joins) {
            if (join.getFromItem() instanceof Table table) {
                inspectTableNode(table, state);
            } else if (join.getFromItem() instanceof Select sub) {
                inspectSelect(sub, state, false);
            }
            if (join.getOnExpressions() != null) {
                for (Expression onExpr : join.getOnExpressions()) {
                    inspectExpression(onExpr, state);
                }
            }
        }
    }

    private void inspectTableNode(Table table, AstPolicyInspection state) {
        if (table == null || state.violationCode != null) {
            return;
        }
        String fullName = table.getFullyQualifiedName();
        if (fullName == null) {
            return;
        }
        String clean = unquoteIdentifier(fullName);
        if (state.cteAliases.contains(clean.toUpperCase(Locale.ROOT))) {
            return;
        }
        checkCatalogAndRecordTable(clean, state);
    }

    private void checkCatalogAndRecordTable(String cleanTable, AstPolicyInspection state) {
        String upper = cleanTable.toUpperCase(Locale.ROOT);
        String bare = bareTableName(upper);
        if (PROHIBITED_SYSTEM_CATALOGS.contains(upper)
                || PROHIBITED_SYSTEM_CATALOGS.contains(bare)
                || upper.startsWith("SYS.")
                || upper.startsWith("PG_CATALOG.")) {
            state.fail(
                    "SYSTEM_CATALOG_PROHIBITED",
                    "Direct query access to restricted system catalog '" + cleanTable + "' is prohibited."
            );
            return;
        }
        state.referencedTables.add(cleanTable);
    }

    private void inspectExpression(Expression expression, AstPolicyInspection state) {
        if (expression == null || state.violationCode != null) {
            return;
        }
        expression.accept(new ExpressionVisitorAdapter<Void>() {
            @Override
            public <S> Void visit(Function function, S context) {
                if (state.violationCode != null) {
                    return null;
                }
                String fnName = function.getName();
                if (fnName != null && isDangerousFunction(fnName)) {
                    state.fail(
                            "DANGEROUS_FUNCTION_PROHIBITED",
                            "Invocation of dangerous or side-effecting function '" + fnName + "' is prohibited."
                    );
                    return null;
                }
                return super.visit(function, context);
            }

            @Override
            public <S> Void visit(Select selectBody, S context) {
                inspectSelect(selectBody, state, false);
                return null;
            }
        });
    }

    private boolean isDangerousFunction(String rawName) {
        String clean = unquoteIdentifier(rawName).toUpperCase(Locale.ROOT);
        if (DANGEROUS_FUNCTIONS_AND_PACKAGES.contains(clean)) {
            return true;
        }
        String[] parts = clean.split("\\.");
        for (String part : parts) {
            if (DANGEROUS_FUNCTIONS_AND_PACKAGES.contains(part)) {
                return true;
            }
        }
        return false;
    }

    private boolean hasRowNumBound(Expression where) {
        if (where == null) {
            return false;
        }
        return where.toString().toUpperCase(Locale.ROOT).contains("ROWNUM");
    }

    private boolean isTautologicalPredicate(Expression expr) {
        if (expr == null) {
            return false;
        }
        String rawTrim = stripOuterParens(expr.toString().trim()).toUpperCase(Locale.ROOT);
        if ("TRUE".equals(rawTrim)) {
            return true;
        }
        if (expr instanceof OrExpression orExpr) {
            return isTautologicalPredicate(orExpr.getLeftExpression())
                    || isTautologicalPredicate(orExpr.getRightExpression());
        }
        if (expr instanceof AndExpression andExpr) {
            return isTautologicalPredicate(andExpr.getLeftExpression())
                    && isTautologicalPredicate(andExpr.getRightExpression());
        }
        if (expr instanceof BinaryExpression bin) {
            LiteralVal left = extractConstantLiteral(bin.getLeftExpression());
            LiteralVal right = extractConstantLiteral(bin.getRightExpression());
            if (left != null && right != null && left.kind == right.kind) {
                int cmp = left.compareTo(right);
                if (bin instanceof EqualsTo) return cmp == 0;
                if (bin instanceof NotEqualsTo) return cmp != 0;
                if (bin instanceof GreaterThan) return cmp > 0;
                if (bin instanceof GreaterThanEquals) return cmp >= 0;
                if (bin instanceof MinorThan) return cmp < 0;
                if (bin instanceof MinorThanEquals) return cmp <= 0;
            }
        }
        return false;
    }

    private String stripOuterParens(String s) {
        String cur = s;
        while (cur.startsWith("(") && cur.endsWith(")") && cur.length() >= 2) {
            cur = cur.substring(1, cur.length() - 1).trim();
        }
        return cur;
    }

    private LiteralVal extractConstantLiteral(Expression expr) {
        if (expr instanceof LongValue lv) {
            return new LiteralVal(LiteralKind.NUMBER, Double.valueOf(lv.getValue()), null);
        }
        if (expr instanceof DoubleValue dv) {
            return new LiteralVal(LiteralKind.NUMBER, dv.getValue(), null);
        }
        if (expr instanceof StringValue sv) {
            return new LiteralVal(LiteralKind.STRING, null, sv.getValue());
        }
        return null;
    }

    private Set<String> collectKnownTableNames(SchemaGraph graph) {
        Set<String> names = new LinkedHashSet<>();
        for (TableMetadata table : graph.tables()) {
            names.add(table.tableName().toUpperCase(Locale.ROOT));
        }
        return names;
    }

    private List<String> filterOutDual(Set<String> tables) {
        return tables.stream()
                .filter(t -> !"DUAL".equalsIgnoreCase(bareTableName(t)))
                .toList();
    }

    private String bareTableName(String qualified) {
        int dot = qualified.lastIndexOf('.');
        return dot >= 0 ? qualified.substring(dot + 1) : qualified;
    }

    private String unquoteIdentifier(String id) {
        return id.replace("\"", "").trim();
    }

    private String computeAstHash(DatabaseEngine dialect, String canonicalSql) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String payload = dialect.name() + "|" + canonicalSql;
            return HexFormat.of().formatHex(digest.digest(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private enum LiteralKind {
        NUMBER,
        STRING
    }

    private record LiteralVal(LiteralKind kind, Double num, String str) {
        int compareTo(LiteralVal other) {
            if (kind == LiteralKind.NUMBER) {
                return Double.compare(this.num, other.num);
            }
            return this.str.compareTo(other.str);
        }
    }

    private static final class AstPolicyInspection {
        final Set<String> cteAliases = new LinkedHashSet<>();
        final Set<String> referencedTables = new LinkedHashSet<>();
        boolean hasTopLevelRowLimit = false;
        String violationCode;
        String violationMessage;

        void fail(String code, String message) {
            if (this.violationCode == null) {
                this.violationCode = code;
                this.violationMessage = message;
            }
        }
    }
}
