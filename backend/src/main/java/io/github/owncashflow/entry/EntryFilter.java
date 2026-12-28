package io.github.owncashflow.entry;

import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Chooses entries of a household. Both dates are included. An entry matches if it is of the kind, has any of the
 * categories, or none if that is asked for, and belongs to any of the members. Refunds are of the kind of the
 * spendings. Without a kind, and in a group without a choice, everything matches. With a note, only entries whose note
 * contains that text match, whatever the case and the kind of apostrophe.
 * IDs that the household doesn't have match nothing.
 */
record EntryFilter(
        LocalDate from,
        LocalDate to,
        @Nullable CategoryKind kind,
        List<UUID> categoryIds,
        boolean withoutCategory,
        List<UUID> memberIds,
        @Nullable String note) {

    static final LocalDate EARLIEST_DATE = LocalDate.of(2000, 1, 1);
    private static final LocalDate LATEST_DATE = LocalDate.of(2099, 12, 31);

    EntryFilter {
        if (from.isBefore(EARLIEST_DATE) || to.isAfter(LATEST_DATE)) {
            throw new InvalidInputException("The dates must be between 1 January 2000 and 31 December 2099.");
        }
        if (from.isAfter(to)) {
            throw new InvalidInputException("The end of the range must not be before its start.");
        }
        note = note == null ? null : Names.checkedSearchText(note);
    }

    /** Without both dates, every date that an entry can have. */
    static EntryFilter of(
            @Nullable LocalDate from,
            @Nullable LocalDate to,
            @Nullable CategoryKind kind,
            List<UUID> categoryIds,
            boolean withoutCategory,
            List<UUID> memberIds,
            @Nullable String note) {
        if ((from == null) != (to == null)) {
            throw new InvalidInputException("Choose both dates or none.");
        }
        return new EntryFilter(
                from == null ? EARLIEST_DATE : from,
                to == null ? LATEST_DATE : to,
                kind, categoryIds, withoutCategory, memberIds, note);
    }
}
