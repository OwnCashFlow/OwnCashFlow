package io.github.owncashflow.actionview;

import io.github.owncashflow.action.ActionKind;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.input.InvalidInputException;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Chooses actions of a household. An action matches if it has any of the types, was done by any of the members, and
 * happened at the start or later, but before the end. An empty list or a missing time matches everything.
 * IDs that the household doesn't have match nothing.
 */
record ActionFilter(List<ActionType> types, List<UUID> memberIds, @Nullable Instant start, @Nullable Instant end) {

    private static final LocalDate EARLIEST_DATE = LocalDate.of(2000, 1, 1);
    private static final LocalDate LATEST_DATE = LocalDate.of(2099, 12, 31);

    /** Both days are included. They start and end at different times in each time zone, so they need one. */
    static ActionFilter of(
            List<ActionKind> kinds,
            List<UUID> memberIds,
            @Nullable LocalDate from,
            @Nullable LocalDate to,
            @Nullable String timeZone) {
        ZoneId zone = timeZone == null ? null : zone(timeZone);
        if (zone == null && (from != null || to != null)) {
            throw new InvalidInputException("Days need a time zone.");
        }
        if (isOutOfRange(from) || isOutOfRange(to)) {
            throw new InvalidInputException("The dates must be between 1 January 2000 and 31 December 2099.");
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw new InvalidInputException("The end of the range must not be before its start.");
        }
        return new ActionFilter(
                Arrays.stream(ActionType.values()).filter(type -> kinds.contains(type.kind())).toList(),
                memberIds,
                from == null ? null : from.atStartOfDay(zone).toInstant(),
                to == null ? null : to.plusDays(1).atStartOfDay(zone).toInstant());
    }

    private static ZoneId zone(String name) {
        try {
            return ZoneId.of(name);
        } catch (DateTimeException exception) {
            throw new InvalidInputException("The time zone is unknown.");
        }
    }

    private static boolean isOutOfRange(@Nullable LocalDate day) {
        return day != null && (day.isBefore(EARLIEST_DATE) || day.isAfter(LATEST_DATE));
    }
}
