package com.querymind.results;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.querymind.auth.SecurityContext;
import com.querymind.common.config.AppProperties;
import com.querymind.user.UserRole;
import com.querymind.workspace.WorkspaceAccessDeniedException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;

class ResultBufferServiceTest {

    private final SecurityContext alice = new SecurityContext("user-a", "uid-a", "alice@example.com", "Alice", UserRole.APPLICATION_USER);
    private final SecurityContext bob = new SecurityContext("user-b", "uid-b", "bob@example.com", "Bob", UserRole.APPLICATION_USER);

    private ResultBufferService serviceWithTtl(long ttlSeconds) {
        AppProperties props = new AppProperties(
                "test", "0.1.0", null, null, null, null, null, null, null, null, null,
                new AppProperties.Results(ttlSeconds, 500, 10)
        );
        return new ResultBufferService(props, new ObjectMapper());
    }

    @Test
    void neutralizesCsvFormulaInjectionCharacters() {
        assertThat(ResultBufferService.escapeCsvCell("=CMD|' /C calc'!A0")).isEqualTo("'=CMD|' /C calc'!A0");
        assertThat(ResultBufferService.escapeCsvCell("+1+2")).isEqualTo("'+1+2");
        assertThat(ResultBufferService.escapeCsvCell("-100")).isEqualTo("'-100");
        assertThat(ResultBufferService.escapeCsvCell("@SUM(A1:A2)")).isEqualTo("'@SUM(A1:A2)");
        assertThat(ResultBufferService.escapeCsvCell("\tmalicious")).isEqualTo("'\tmalicious");
        assertThat(ResultBufferService.escapeCsvCell("normal, text")).isEqualTo("\"normal, text\"");
        assertThat(ResultBufferService.escapeCsvCell(null)).isEqualTo("");
    }

    @Test
    void supportsPaginationSortingFilteringAndBlocksCrossTenantAccess() {
        ResultBufferService service = serviceWithTtl(60);
        service.storeResult(
                "ws-1",
                "user-a",
                "exec-1",
                List.of(new ColumnInfo("id", "INT"), new ColumnInfo("note", "VARCHAR")),
                List.of(
                        List.of(10, "=1+1"),
                        List.of(2, "alpha"),
                        List.of(5, "beta")
                ),
                false
        );

        PagedResultResponse page = service.getPage(alice, "ws-1", "exec-1", 0, 2, "id", "asc", null);
        assertThat(page.totalBufferedRows()).isEqualTo(3);
        assertThat(page.rows()).hasSize(2);
        assertThat(page.rows().get(0).get(0)).isEqualTo(2);
        assertThat(page.rows().get(1).get(0)).isEqualTo(5);

        PagedResultResponse filtered = service.getPage(alice, "ws-1", "exec-1", 0, 10, null, "asc", "alp");
        assertThat(filtered.filteredRows()).isEqualTo(1);
        assertThat(filtered.rows().get(0).get(1)).isEqualTo("alpha");

        String csv = new String(service.exportCsv(alice, "ws-1", "exec-1"), StandardCharsets.UTF_8);
        assertThat(csv).contains("'=1+1");

        assertThatThrownBy(() -> service.getPage(bob, "ws-1", "exec-1", 0, 10, null, "asc", null))
                .isInstanceOf(WorkspaceAccessDeniedException.class);
        assertThatThrownBy(() -> service.exportCsv(alice, "ws-other", "exec-1"))
                .isInstanceOf(WorkspaceAccessDeniedException.class);
    }

    @Test
    void expiredBufferThrowsGoneErrorInsteadOfSilentReExecution() {
        ResultBufferService service = serviceWithTtl(60);
        service.storeResultWithExpiry(
                "ws-1",
                "user-a",
                "exec-expired",
                List.of(new ColumnInfo("id", "INT")),
                List.of(List.of(1)),
                false,
                java.time.Instant.now().minusSeconds(5)
        );
        assertThatThrownBy(() -> service.getPage(alice, "ws-1", "exec-expired", 0, 10, null, "asc", null))
                .isInstanceOf(ResultBufferExpiredException.class);
    }
}
