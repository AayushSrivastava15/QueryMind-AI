package com.querymind.schema;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Lexical token matching with bidirectional Foreign-Key Graph Expansion (ADR-006 baseline).
 */
@Component
public class LexicalFkSchemaRetriever implements SchemaRetriever {

    private static final Set<String> STOP_WORDS = Set.of(
            "the", "and", "for", "with", "from", "that", "this", "what", "which", "show",
            "list", "give", "find", "get", "all", "how", "many", "much", "where", "when",
            "who", "have", "has", "are", "was", "were", "per", "each", "total", "count",
            "average", "avg", "sum", "top", "bottom", "order", "by", "group", "table", "data"
    );

    @Override
    public SchemaSlice retrieve(SchemaGraph graph, String naturalLanguagePrompt, int maxTables) {
        List<TableMetadata> allTables = graph.tables();
        int cap = Math.max(1, maxTables);
        if (allTables.size() <= cap) {
            return new SchemaSlice(graph.engine(), allTables.size(), allTables);
        }

        Set<String> queryTokens = tokenize(naturalLanguagePrompt);
        Map<String, TableMetadata> byUpperName = new LinkedHashMap<>();
        Map<String, Set<String>> adjacency = new HashMap<>();

        for (TableMetadata table : allTables) {
            String key = table.tableName().toUpperCase(Locale.ROOT);
            byUpperName.put(key, table);
            adjacency.computeIfAbsent(key, k -> new HashSet<>());
        }

        for (TableMetadata table : allTables) {
            String src = table.tableName().toUpperCase(Locale.ROOT);
            for (ForeignKeyMetadata fk : table.foreignKeys()) {
                if (fk.targetTable() != null) {
                    String tgt = fk.targetTable().toUpperCase(Locale.ROOT);
                    if (byUpperName.containsKey(tgt)) {
                        adjacency.computeIfAbsent(src, k -> new HashSet<>()).add(tgt);
                        adjacency.computeIfAbsent(tgt, k -> new HashSet<>()).add(src);
                    }
                }
            }
        }

        record ScoredTable(TableMetadata table, int score) {}
        List<ScoredTable> scored = allTables.stream()
                .map(t -> new ScoredTable(t, scoreTable(t, queryTokens)))
                .sorted(Comparator.comparingInt(ScoredTable::score).reversed()
                        .thenComparing(st -> st.table().tableName()))
                .toList();

        List<TableMetadata> selected = new ArrayList<>();
        Set<String> selectedNames = new HashSet<>();
        Queue<String> expansionQueue = new ArrayDeque<>();

        int seedLimit = Math.max(2, (cap * 2) / 3);
        for (ScoredTable st : scored) {
            if (selected.size() >= seedLimit) {
                break;
            }
            if (st.score() > 0 || selected.isEmpty()) {
                String key = st.table().tableName().toUpperCase(Locale.ROOT);
                if (selectedNames.add(key)) {
                    selected.add(st.table());
                    expansionQueue.add(key);
                }
            }
        }

        // Expand 1-2 FK hops to include join & bridge tables
        while (!expansionQueue.isEmpty() && selected.size() < cap) {
            String current = expansionQueue.poll();
            for (String neighbor : adjacency.getOrDefault(current, Set.of())) {
                if (selected.size() >= cap) {
                    break;
                }
                if (selectedNames.add(neighbor)) {
                    TableMetadata neighborTable = byUpperName.get(neighbor);
                    if (neighborTable != null) {
                        selected.add(neighborTable);
                    }
                }
            }
        }

        // Fill remaining slots if seeds + FK neighbors were smaller than cap and query had weak lexical overlap
        for (ScoredTable st : scored) {
            if (selected.size() >= Math.min(cap, 6)) {
                break;
            }
            String key = st.table().tableName().toUpperCase(Locale.ROOT);
            if (selectedNames.add(key)) {
                selected.add(st.table());
            }
        }

        return new SchemaSlice(graph.engine(), allTables.size(), selected);
    }

    private int scoreTable(TableMetadata table, Set<String> queryTokens) {
        if (queryTokens.isEmpty()) {
            return 0;
        }
        int score = 0;
        Set<String> tableTokens = tokenize(table.tableName());
        String lowerTableName = table.tableName().toLowerCase(Locale.ROOT);
        for (String qt : queryTokens) {
            if (tableTokens.contains(qt)) {
                score += 8;
            } else if (lowerTableName.contains(qt)) {
                score += 4;
            } else if (hasFuzzyTokenMatch(qt, tableTokens)) {
                score += 5;
            }
        }
        for (ColumnMetadata col : table.columns()) {
            Set<String> colTokens = tokenize(col.name());
            for (String qt : queryTokens) {
                if (colTokens.contains(qt)) {
                    score += 3;
                } else if (hasFuzzyTokenMatch(qt, colTokens)) {
                    score += 2;
                }
            }
        }
        return score;
    }

    private boolean hasFuzzyTokenMatch(String queryToken, Set<String> targetTokens) {
        if (queryToken.length() < 4) {
            return false;
        }
        int maxDistance = queryToken.length() >= 6 ? 2 : 1;
        for (String target : targetTokens) {
            if (Math.abs(queryToken.length() - target.length()) > maxDistance) {
                continue;
            }
            if (levenshteinDistance(queryToken, target) <= maxDistance) {
                return true;
            }
        }
        return false;
    }

    private int levenshteinDistance(String a, String b) {
        int[] prev = new int[b.length() + 1];
        int[] curr = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) {
            prev[j] = j;
        }
        for (int i = 1; i <= a.length(); i++) {
            curr[0] = i;
            for (int j = 1; j <= b.length(); j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                curr[j] = Math.min(Math.min(curr[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
            }
            int[] tmp = prev;
            prev = curr;
            curr = tmp;
        }
        return prev[b.length()];
    }

    private Set<String> tokenize(String text) {
        if (!StringUtils.hasText(text)) {
            return Set.of();
        }
        String normalized = text
                .replaceAll("([a-z])([A-Z])", "$1 $2")
                .toLowerCase(Locale.ROOT);
        String[] raw = normalized.split("[^a-z0-9]+");
        Set<String> result = new HashSet<>();
        for (String token : raw) {
            if (token.length() < 2 || STOP_WORDS.contains(token)) {
                continue;
            }
            result.add(token);
            String singular = stemPlural(token);
            if (singular.length() >= 2) {
                result.add(singular);
            }
        }
        return result;
    }

    private String stemPlural(String word) {
        if (word.endsWith("ies") && word.length() > 4) {
            return word.substring(0, word.length() - 3) + "y";
        }
        if (word.endsWith("ses") && word.length() > 4) {
            return word.substring(0, word.length() - 2);
        }
        if (word.endsWith("s") && !word.endsWith("ss") && word.length() > 3) {
            return word.substring(0, word.length() - 1);
        }
        return word;
    }
}
