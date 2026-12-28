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

    /**
     * The same values, with the names from the previous ones where the category or member is still the same. Otherwise
     * a rename while the entry is being saved would look like a change of the entry.
     */
    EntryValues withUnchangedNamesOf(EntryValues previous) {
        boolean sameCategory = category != null && previous.category != null
                && category.id().equals(previous.category.id());
        boolean sameMember = member.userId().equals(previous.member.userId());
        return new EntryValues(
                type, date, amount, currency, exchangeRate, rateDirection, baseAmount,
                sameCategory ? previous.category : category,
                sameMember ? previous.member : member,
                note);
    }

    /** Spring logs response bodies at debug level, so the private content is left out. */
    @Override
    public String toString() {
        return "EntryValues[]";
    }
}
