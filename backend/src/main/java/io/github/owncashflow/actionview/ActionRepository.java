package io.github.owncashflow.actionview;

import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.action.ActionValues;
import io.github.owncashflow.actionview.Action.Actor;
import io.github.owncashflow.category.CategoryValues;
import io.github.owncashflow.entry.EntryValues;
import io.github.owncashflow.household.HouseholdValues;
import io.github.owncashflow.user.MemberValues;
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
                               a.old_values, a.new_values, e.id IS NOT NULL AS entry_exists
                        FROM action a
                        LEFT JOIN app_user u ON u.id = a.actor_id
                        LEFT JOIN entry e ON e.household_id = a.household_id AND e.id = a.subject_id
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
        ActionType type = ActionType.valueOf(row.getString("type"));
        return new Action(
                row.getObject("id", UUID.class),
                row.getObject("happened_at", OffsetDateTime.class).toInstant(),
                type,
                actorId == null ? null : new Actor(actorId, row.getString("actor_name")),
                row.getObject("subject_id", UUID.class),
                row.getBoolean("entry_exists"),
                values(type, row.getString("old_values")),
                values(type, row.getString("new_values")));
    }

    private @Nullable ActionValues values(ActionType type, @Nullable String json) {
        return json == null ? null : jsonMapper.readValue(json, classOfValues(type));
    }

    private static Class<? extends ActionValues> classOfValues(ActionType type) {
        return switch (type) {
            case ENTRY_ADDED, ENTRY_CHANGED, ENTRY_DELETED -> EntryValues.class;
            case CATEGORY_ADDED, CATEGORY_RENAMED, CATEGORY_ARCHIVED, CATEGORY_RESTORED -> CategoryValues.class;
            case HOUSEHOLD_SET_UP -> HouseholdValues.class;
            case MEMBER_ADDED, MEMBER_DEACTIVATED, MEMBER_REACTIVATED, MEMBER_PASSWORD_RESET, NAME_CHANGED ->
                    MemberValues.class;
            case PASSWORD_CHANGED, OWNER_PASSWORD_RESET, SIGNED_IN, SIGNED_OUT ->
                    throw new IllegalStateException(type + " has no values.");
        };
    }
}
