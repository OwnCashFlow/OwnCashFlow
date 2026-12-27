package io.github.owncashflow.entry;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A stored entry, with the current names of its category and of its member. */
record Entry(
        UUID id,
        EntryType type,
        LocalDate date,
        BigDecimal amount,
        String currency,
        BigDecimal exchangeRate,
        RateDirection rateDirection,
        BigDecimal baseAmount,
        @Nullable EntryCategory category,
        EntryMember member,
        @Nullable String note) {

    record EntryCategory(UUID id, String name) {
    }

    record EntryMember(UUID userId, String displayName) {
    }
}
