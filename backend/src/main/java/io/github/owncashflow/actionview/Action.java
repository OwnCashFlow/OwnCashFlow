package io.github.owncashflow.actionview;

import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.action.ActionValues;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A recorded action. The actor has the current name and is null for what happened on the host. The type decides what
 * the subject is and which values there are.
 */
record Action(
        UUID id,
        Instant happenedAt,
        ActionType type,
        @Nullable Actor actor,
        @Nullable UUID subjectId,
        boolean entryExists,
        @Nullable ActionValues oldValues,
        @Nullable ActionValues newValues) {

    record Actor(UUID userId, String displayName) {
    }
}
