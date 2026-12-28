package io.github.owncashflow.actionview;

import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.actionview.Action.Actor;
import io.github.owncashflow.entry.EntryValues;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

@Repository
class ActionRepository {

    private final JdbcClient jdbcClient;
    private final JsonMapper jsonMapper;

    ActionRepository(JdbcClient jdbcClient, JsonMapper jsonMapper) {
        this.jdbcClient = jdbcClient;
        this.jsonMapper = jsonMapper;
    }

    /** Newest first. */
    List<Action> findNewest(UUID householdId, int limit) {
        return jdbcClient.sql("""
                        SELECT a.id, a.happened_at, a.type, a.actor_id, u.display_name AS actor_name, a.subject_id,
                               a.old_values, a.new_values,
                               EXISTS (
                                   SELECT 1 FROM entry e WHERE e.household_id = a.household_id AND e.id = a.subject_id
                               ) AS entry_exists
                        FROM action a
                        LEFT JOIN app_user u ON u.id = a.actor_id
                        WHERE a.household_id = :householdId
                        ORDER BY a.happened_at DESC, a.id DESC
                        LIMIT :limit
                        """)
                .param("householdId", householdId)
                .param("limit", limit)
                .query(this::action)
                .list();
    }

    private Action action(ResultSet row, int rowNumber) throws SQLException {
        UUID actorId = row.getObject("actor_id", UUID.class);
        return new Action(
                row.getObject("id", UUID.class),
                row.getObject("happened_at", OffsetDateTime.class).toInstant(),
                ActionType.valueOf(row.getString("type")),
                actorId == null ? null : new Actor(actorId, row.getString("actor_name")),
                row.getObject("subject_id", UUID.class),
                row.getBoolean("entry_exists"),
                entryValues(row.getString("old_values")),
                entryValues(row.getString("new_values")));
    }

    private @Nullable EntryValues entryValues(@Nullable String json) {
        return json == null ? null : jsonMapper.readValue(json, EntryValues.class);
    }
}
