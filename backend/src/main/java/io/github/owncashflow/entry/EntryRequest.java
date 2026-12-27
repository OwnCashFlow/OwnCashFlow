package io.github.owncashflow.entry;

import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * An entry as a person entered it. The exchange rate and its direction may only be missing for the base currency,
 * and the category only if there is a note.
 */
record EntryRequest(
        EntryType type,
        LocalDate date,
        String amount,
        String currency,
        @Nullable String exchangeRate,
        @Nullable RateDirection rateDirection,
        @Nullable UUID categoryId,
        UUID memberId,
        @Nullable String note) {

    EntryRequest {
        Objects.requireNonNull(type, "type");
        Objects.requireNonNull(date, "date");
        Objects.requireNonNull(amount, "amount");
        Objects.requireNonNull(currency, "currency");
        Objects.requireNonNull(memberId, "memberId");
    }

    /** Spring logs request bodies at debug level, so the private content is left out. */
    @Override
    public String toString() {
        return "EntryRequest[]";
    }
}
