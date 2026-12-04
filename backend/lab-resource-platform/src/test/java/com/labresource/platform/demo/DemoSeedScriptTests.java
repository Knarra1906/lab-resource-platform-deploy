package com.labresource.platform.demo;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DemoSeedScriptTests {

    @Test
    void demoDataSeederExecutesStandardSqlStatementsWithoutDollarQuotedBlocks() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        Connection connection = mock(Connection.class);
        Statement statement = mock(Statement.class);

        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.createStatement()).thenReturn(statement);
        when(statement.execute(anyString())).thenReturn(false);
        when(statement.getMoreResults()).thenReturn(false);
        when(statement.getUpdateCount()).thenReturn(-1);

        DemoDataSeeder seeder = new DemoDataSeeder(dataSource);
        seeder.resetAndSeedDemoData();

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(statement, atLeast(30)).execute(sqlCaptor.capture());

        List<String> executedStatements = sqlCaptor.getAllValues();
        for (String sql : executedStatements) {
            assertFalse(sql.contains("$$"), "Executed SQL statement must not contain dollar-quoting: " + sql);
            assertFalse(sql.stripLeading().toUpperCase().startsWith("DO "), "Executed SQL must not start a DO block: " + sql);
        }
        assertTrue(
                executedStatements.stream().anyMatch(s -> s.contains("INSERT INTO equipment_operating_hours") && s.contains("generate_series(1, 9)")),
                "Expected set-based equipment_operating_hours INSERT statement"
        );
        assertTrue(
                executedStatements.stream().anyMatch(s -> s.contains("INSERT INTO daily_utilization_snapshots") && s.contains("generate_series(1, 5)")),
                "Expected set-based monthly daily_utilization_snapshots INSERT statement"
        );
    }
}
