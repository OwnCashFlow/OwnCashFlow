package io.github.owncashflow.status;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class SchemaVersionRepository {

    private final JdbcClient jdbcClient;

    SchemaVersionRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Reads the version of the last applied migration from Flyway's history table. */
    String currentVersion() {
        return jdbcClient.sql("""
                        SELECT version
                        FROM flyway_schema_history
                        WHERE success AND version IS NOT NULL
                        ORDER BY installed_rank DESC
                        LIMIT 1
                        """)
                .query(String.class)
                .single();
    }
}
