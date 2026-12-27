package io.github.owncashflow.entry;

import io.github.owncashflow.input.InvalidInputException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Chooses entries of a household. Both dates are included. An entry matches if it has any of the categories, or
 * none if that is asked for, and was paid by any of the members. A group without a choice matches everything.
 * IDs that the household doesn't have match nothing.
 */
record EntryFilter(
        LocalDate from, LocalDate to, List<UUID> categoryIds, boolean withoutCategory, List<UUID> memberIds) {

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
    static EntryFilter ofAnyDate(List<UUID> categoryIds, boolean withoutCategory, List<UUID> memberIds) {
        return new EntryFilter(EARLIEST_DATE, LATEST_DATE, categoryIds, withoutCategory, memberIds);
    }
}
