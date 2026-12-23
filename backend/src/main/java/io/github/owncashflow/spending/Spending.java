package io.github.owncashflow.spending;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A stored spending, with the current names of its category and of the person who paid. */
record Spending(
        UUID id,
        LocalDate spentOn,
        BigDecimal amount,
        String currency,
        BigDecimal exchangeRate,
        RateDirection rateDirection,
        BigDecimal baseAmount,
        @Nullable SpendingCategory category,
        SpendingPayer paidBy,
        @Nullable String note) {

    record SpendingCategory(UUID id, String name) {
    }

    record SpendingPayer(UUID userId, String displayName) {
    }
}
