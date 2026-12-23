package io.github.owncashflow.spending;

import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A spending as a person entered it. The exchange rate and its direction may only be missing for the base currency,
 * and the category only if there is a note.
 */
record SpendingRequest(
        LocalDate spentOn,
        String amount,
        String currency,
        @Nullable String exchangeRate,
        @Nullable RateDirection rateDirection,
        @Nullable UUID categoryId,
        UUID paidBy,
        @Nullable String note) {

    SpendingRequest {
        Objects.requireNonNull(spentOn, "spentOn");
        Objects.requireNonNull(amount, "amount");
        Objects.requireNonNull(currency, "currency");
        Objects.requireNonNull(paidBy, "paidBy");
    }

    /** Spring logs request bodies at debug level, so the private content is left out. */
    @Override
    public String toString() {
        return "SpendingRequest[]";
    }
}
