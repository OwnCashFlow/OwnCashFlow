package io.github.owncashflow.action;

import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** Records who did what in a household, with the old and new values. Nothing in the app changes or deletes it. */
@Service
public class ActionLogService {

    private final JdbcClient jdbcClient;
    private final JsonMapper jsonMapper;

    ActionLogService(JdbcClient jdbcClient, JsonMapper jsonMapper) {
        this.jdbcClient = jdbcClient;
        this.jsonMapper = jsonMapper;
    }

    /**
     * Only works in the transaction of the action itself, so that neither exists without the other. The old values
     * must have been read after locking their row, or they may be older than what the action replaced. The subject is
     * the entry, category or person concerned, and null for the household itself. The actor is null for what happens
     * on the host.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void record(
            UUID householdId, @Nullable UUID actorId, ActionType type, @Nullable UUID subjectId,
            @Nullable ActionValues oldValues, @Nullable ActionValues newValues) {
        jdbcClient.sql("""
                        INSERT INTO action (household_id, actor_id, type, subject_id, old_values, new_values)
                        VALUES (:householdId, :actorId, :type, :subjectId,
                                CAST(:oldValues AS JSONB), CAST(:newValues AS JSONB))
                        """)
                .param("householdId", householdId)
                .param("actorId", actorId)
                .param("type", type.name())
                .param("subjectId", subjectId)
                .param("oldValues", json(oldValues))
                .param("newValues", json(newValues))
                .update();
    }

    /** Only the command on the host can run after an update, but before the app has added the table. */
    public boolean hasTable() {
        return jdbcClient.sql("SELECT to_regclass('action') IS NOT NULL").query(Boolean.class).single();
    }

    private @Nullable String json(@Nullable ActionValues values) {
        return values == null ? null : jsonMapper.writeValueAsString(values);
    }
}
