package io.github.owncashflow.entry;

import io.github.owncashflow.action.ActionValues;
import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.entry.Entry.EntryCategory;
import io.github.owncashflow.entry.Entry.EntryMember;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/**
 * The values of an entry at the time of an action, with the names its category and member had. Amounts and rates are
 * text, as in the API. They are only shown, never calculated with.
 */
public record EntryValues(
        EntryType type,
        LocalDate date,
        String amount,
        String currency,
        String exchangeRate,
        RateDirection rateDirection,
        String baseAmount,
        @Nullable EntryCategory category,
        EntryMember member,
        @Nullable String note) implements ActionValues {

    static EntryValues of(Entry entry, String baseCurrency) {
        return new EntryValues(
                entry.type(),
                entry.date(),
                Money.formatAmount(entry.amount(), Currencies.decimals(entry.currency())),
                entry.currency(),
                Money.formatRate(entry.exchangeRate()),
                entry.rateDirection(),
                Money.formatAmount(entry.baseAmount(), Currencies.decimals(baseCurrency)),
                entry.category(),
                entry.member(),
                entry.note());
    }

    /** Spring logs response bodies at debug level, so the private content is left out. */
    @Override
    public String toString() {
        return "EntryValues[]";
    }
}
