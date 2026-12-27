package io.github.owncashflow.entry;

import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.input.InvalidInputException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Chooses entries of a household. Both dates are included. An entry matches if it is of the kind, has any of the
 * categories, or none if that is asked for, and belongs to any of the members. Refunds are of the kind of the
 * spendings. Without a kind, and in a group without a choice, everything matches.
 * IDs that the household doesn't have match nothing.
 */
record EntryFilter(
        LocalDate from,
        LocalDate to,
        @Nullable CategoryKind kind,
        List<UUID> categoryIds,
        boolean withoutCategory,
        List<UUID> memberIds) {

    static final LocalDate EARLIEST_DATE = LocalDate.of(2000, 1, 1);
    private static final LocalDate LATEST_DATE = LocalDate.of(2099, 12, 31);

    EntryFilter {
        if (from.isBefore(EARLIEST_DATE) || to.isAfter(LATEST_DATE)) {
            throw new InvalidInputException("The dates must be between 1 January 2000 and 31 December 2099.");
        }
        if (from.isAfter(to)) {
            throw new InvalidInputException("The end of the range must not be before its start.");
        }
    }

    /** Every date that an entry can have. */
    static EntryFilter ofAnyDate(
            @Nullable CategoryKind kind, List<UUID> categoryIds, boolean withoutCategory, List<UUID> memberIds) {
        return new EntryFilter(EARLIEST_DATE, LATEST_DATE, kind, categoryIds, withoutCategory, memberIds);
    }
}
