package com.querymind.results;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.workspace.WorkspaceAccessDeniedException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Owner-scoped, TTL-bound transient result buffer supporting pagination, sorting, filtering,
 * and CSV formula-injection-safe exports without silent SQL re-execution (Component 17).
 */
@Service
public class ResultBufferService {

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final Map<String, BufferedEntry> buffer = new LinkedHashMap<>(16, 0.75f, true);

    public ResultBufferService(AppProperties appProperties, ObjectMapper objectMapper) {
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
    }

    public synchronized Instant storeResult(
            String workspaceId,
            String ownerUserId,
            String executionId,
            List<ColumnInfo> columns,
            List<List<Object>> rows,
            boolean truncated
    ) {
        evictExpired();
        int maxEntries = appProperties.results().maxBufferedResults();
        while (buffer.size() >= maxEntries && !buffer.isEmpty()) {
            Iterator<Map.Entry<String, BufferedEntry>> it = buffer.entrySet().iterator();
            it.next();
            it.remove();
        }
        Instant expiresAt = Instant.now().plusSeconds(appProperties.results().bufferTtlSeconds());
        return storeResultWithExpiry(workspaceId, ownerUserId, executionId, columns, rows, truncated, expiresAt);
    }

    synchronized Instant storeResultWithExpiry(
            String workspaceId,
            String ownerUserId,
            String executionId,
            List<ColumnInfo> columns,
            List<List<Object>> rows,
            boolean truncated,
            Instant expiresAt
    ) {
        buffer.put(
                executionId,
                new BufferedEntry(
                        workspaceId,
                        ownerUserId,
                        executionId,
                        List.copyOf(columns),
                        rows.stream().<List<Object>>map(ArrayList::new).toList(),
                        truncated,
                        expiresAt
                )
        );
        return expiresAt;
    }

    public synchronized PagedResultResponse getPage(
            SecurityContext ctx,
            String workspaceId,
            String executionId,
            int page,
            int pageSize,
            String sortBy,
            String sortDir,
            String filter
    ) {
        BufferedEntry entry = requireOwnedActiveEntry(ctx, workspaceId, executionId);
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, pageSize), 200);

        List<List<Object>> working = applyFilterAndSort(entry, filter, sortBy, sortDir);
        int fromIdx = Math.min(safePage * safeSize, working.size());
        int toIdx = Math.min(fromIdx + safeSize, working.size());
        List<List<Object>> slice = working.subList(fromIdx, toIdx);

        return new PagedResultResponse(
                entry.executionId(),
                entry.columns(),
                slice,
                safePage,
                safeSize,
                entry.rows().size(),
                working.size(),
                entry.truncated(),
                entry.expiresAt()
        );
    }

    public synchronized byte[] exportCsv(SecurityContext ctx, String workspaceId, String executionId) {
        BufferedEntry entry = requireOwnedActiveEntry(ctx, workspaceId, executionId);
        int maxRows = appProperties.results().maxExportRows();
        StringBuilder sb = new StringBuilder(1024);

        for (int c = 0; c < entry.columns().size(); c++) {
            if (c > 0) sb.append(',');
            sb.append(escapeCsvCell(entry.columns().get(c).name()));
        }
        sb.append("\r\n");

        int limit = Math.min(entry.rows().size(), maxRows);
        for (int r = 0; r < limit; r++) {
            List<Object> row = entry.rows().get(r);
            for (int c = 0; c < row.size(); c++) {
                if (c > 0) sb.append(',');
                sb.append(escapeCsvCell(row.get(c)));
            }
            sb.append("\r\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public synchronized byte[] exportJson(SecurityContext ctx, String workspaceId, String executionId) {
        BufferedEntry entry = requireOwnedActiveEntry(ctx, workspaceId, executionId);
        int maxRows = appProperties.results().maxExportRows();
        int limit = Math.min(entry.rows().size(), maxRows);

        List<Map<String, Object>> objects = new ArrayList<>(limit);
        for (int r = 0; r < limit; r++) {
            List<Object> row = entry.rows().get(r);
            Map<String, Object> obj = new LinkedHashMap<>();
            for (int c = 0; c < entry.columns().size(); c++) {
                obj.put(entry.columns().get(c).name(), c < row.size() ? row.get(c) : null);
            }
            objects.add(obj);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("executionId", entry.executionId());
        payload.put("rowCount", objects.size());
        payload.put("truncated", entry.truncated());
        payload.put("rows", objects);

        try {
            return objectMapper.writeValueAsBytes(payload);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize JSON export.", ex);
        }
    }

    /**
     * Neutralizes spreadsheet formula injection (CWE-1236) by prefixing risky leading characters with a single quote.
     */
    static String escapeCsvCell(Object value) {
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value);
        if (!text.isEmpty()) {
            char first = text.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                text = "'" + text;
            }
        }
        boolean needsQuoting = text.indexOf(',') >= 0
                || text.indexOf('"') >= 0
                || text.indexOf('\n') >= 0
                || text.indexOf('\r') >= 0;
        if (needsQuoting) {
            return "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return text;
    }

    private BufferedEntry requireOwnedActiveEntry(SecurityContext ctx, String workspaceId, String executionId) {
        evictExpired();
        BufferedEntry entry = buffer.get(executionId);
        if (entry == null) {
            throw new ResultBufferExpiredException(
                    "Buffered query result has expired or is unavailable. Re-run the query explicitly to fetch fresh results."
            );
        }
        if (!entry.workspaceId().equals(workspaceId) || !entry.ownerUserId().equals(ctx.userId())) {
            throw new WorkspaceAccessDeniedException("You do not have permission to access these query results.");
        }
        return entry;
    }

    private List<List<Object>> applyFilterAndSort(
            BufferedEntry entry,
            String filter,
            String sortBy,
            String sortDir
    ) {
        List<List<Object>> rows = entry.rows();
        if (StringUtils.hasText(filter)) {
            String needle = filter.trim().toLowerCase(Locale.ROOT);
            rows = rows.stream()
                    .filter(row -> row.stream()
                            .anyMatch(cell -> cell != null && String.valueOf(cell).toLowerCase(Locale.ROOT).contains(needle)))
                    .toList();
        } else {
            rows = new ArrayList<>(rows);
        }

        if (StringUtils.hasText(sortBy)) {
            int colIdx = findColumnIndex(entry.columns(), sortBy.trim());
            if (colIdx >= 0) {
                boolean desc = "desc".equalsIgnoreCase(sortDir);
                Comparator<List<Object>> cmp = (a, b) -> compareCells(
                        colIdx < a.size() ? a.get(colIdx) : null,
                        colIdx < b.size() ? b.get(colIdx) : null
                );
                rows = new ArrayList<>(rows);
                rows.sort(desc ? cmp.reversed() : cmp);
            }
        }
        return rows;
    }

    private int findColumnIndex(List<ColumnInfo> columns, String name) {
        for (int i = 0; i < columns.size(); i++) {
            if (columns.get(i).name().equalsIgnoreCase(name)) {
                return i;
            }
        }
        return -1;
    }

    private int compareCells(Object a, Object b) {
        if (a == null && b == null) return 0;
        if (a == null) return 1;
        if (b == null) return -1;
        if (a instanceof Number na && b instanceof Number nb) {
            return Double.compare(na.doubleValue(), nb.doubleValue());
        }
        return String.valueOf(a).compareToIgnoreCase(String.valueOf(b));
    }

    private void evictExpired() {
        Instant now = Instant.now();
        buffer.entrySet().removeIf(e -> now.isAfter(e.getValue().expiresAt()));
    }

    private record BufferedEntry(
            String workspaceId,
            String ownerUserId,
            String executionId,
            List<ColumnInfo> columns,
            List<List<Object>> rows,
            boolean truncated,
            Instant expiresAt
    ) {
    }
}
