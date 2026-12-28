package io.github.owncashflow.actionview;

import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.entry.EntryValues;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A recorded action. The actor has the current name and is null for what happened on the host. */
record Action(
        UUID id,
        Instant happenedAt,
        ActionType type,
        @Nullable Actor actor,
        UUID entryId,
        boolean entryExists,
        @Nullable EntryValues oldValues,
        @Nullable EntryValues newValues) {

    record Actor(UUID userId, String displayName) {
    }
}
