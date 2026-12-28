package io.github.owncashflow.entry;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.entry.EntryRepository.CheckedEntry;
import io.github.owncashflow.entry.EntrySummary.Interval;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import io.github.owncashflow.user.CurrentUser.Membership;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class EntryService {

    private static final int RECENT = 20;
    /** Older rates are no useful suggestion. Two years still cover a trip once a year. */
    private static final int YEARS_OF_LAST_RATES = 2;

    private final EntryRepository entryRepository;
    private final ActionLogService actionLogService;

    EntryService(EntryRepository entryRepository, ActionLogService actionLogService) {
        this.entryRepository = entryRepository;
        this.actionLogService = actionLogService;
    }

    /** Newest date first. Without a limit, all of them. */
    List<Entry> matching(UUID householdId, EntryFilter filter, @Nullable Integer limit) {
        if (limit != null && limit < 1) {
            throw new InvalidInputException("The limit must be at least 1.");
        }
        return entryRepository.findMatching(householdId, filter, limit);
    }

    /** All numbers come from one query, so they match each other. Without an interval, there are none over time. */
    EntrySummary summary(UUID householdId, EntryFilter filter, @Nullable Interval interval) {
        return EntrySummary.of(filter, interval, entryRepository.findDailyTotals(householdId, filter));
    }

    /** All numbers come from one query, so they match each other. */
    EntriesByMonth byMonth(UUID householdId, EntryFilter filter) {
        return EntriesByMonth.of(entryRepository.findMonthlyTotals(householdId, filter));
    }

    /** The last ones entered, newest first, whatever their date. */
    List<Entry> recent(UUID householdId) {
        return entryRepository.findRecent(householdId, RECENT);
    }

    /** One for each foreign currency of the household's entries of the last two years. */
    List<LastRate> lastRates(Membership household) {
        return entryRepository.findLastRates(
                household.householdId(), household.baseCurrency(), LocalDate.now().minusYears(YEARS_OF_LAST_RATES));
    }

    @Transactional
    Entry add(Membership household, UUID actorId, EntryRequest request) {
        UUID id = entryRepository.create(household.householdId(), checked(household, request, null));
        Entry added = find(household.householdId(), id);
        actionLogService.record(household.householdId(), actorId, ActionType.ENTRY_ADDED, id,
                null, EntryValues.of(added, household.baseCurrency()));
        return added;
    }

    Entry find(UUID householdId, UUID id) {
        return entryRepository.find(householdId, id).orElseThrow(EntryNotFoundException::new);
    }

    /**
     * Replaces everything. The converted amount is calculated again, from the rate in the request. Saving the same
     * values again is not recorded.
     */
    @Transactional
    Entry change(Membership household, UUID actorId, UUID id, EntryRequest request) {
        Entry previous = findLocked(household.householdId(), id);
        entryRepository.change(household.householdId(), id, checked(household, request, previous));
        Entry changed = find(household.householdId(), id);

        EntryValues oldValues = EntryValues.of(previous, household.baseCurrency());
        EntryValues newValues = EntryValues.of(changed, household.baseCurrency()).withUnchangedNamesOf(oldValues);
        if (!newValues.equals(oldValues)) {
            actionLogService.record(household.householdId(), actorId, ActionType.ENTRY_CHANGED, id,
                    oldValues, newValues);
        }
        return changed;
    }

    @Transactional
    void delete(Membership household, UUID actorId, UUID id) {
        Entry deleted = findLocked(household.householdId(), id);
        entryRepository.delete(household.householdId(), id);
        actionLogService.record(household.householdId(), actorId, ActionType.ENTRY_DELETED, id,
                EntryValues.of(deleted, household.baseCurrency()), null);
    }

    /** Nobody else can change or delete the entry until the end of the transaction. */
    private Entry findLocked(UUID householdId, UUID id) {
        if (!entryRepository.lock(householdId, id)) {
            throw new EntryNotFoundException();
        }
        return find(householdId, id);
    }

    /**
     * Archived categories and inactive members are accepted, because an old receipt may need them.
     * An entry being changed, the previous one, may keep its currency and the decimals of its amount.
     */
    private CheckedEntry checked(
            Membership household, EntryRequest request, @Nullable Entry previous) {
        boolean keepsCurrency = previous != null && request.currency().equals(previous.currency());
        // Both stay usable after they have left the list. The base currency can't be changed at all.
        if (!request.currency().equals(household.baseCurrency())
                && !keepsCurrency
                && !Currencies.codes().contains(request.currency())) {
            throw new InvalidInputException("Choose a currency from the list.");
        }
        int decimals = Currencies.decimals(request.currency());
        if (keepsCurrency) {
            // The currency may have had more decimals when the amount was entered.
            decimals = Math.max(decimals, previous.amount().stripTrailingZeros().scale());
        }
        BigDecimal amount = Money.parseAmount(request.amount(), decimals);
        ExchangeRate rate = checkedRate(household.baseCurrency(), request);
        BigDecimal baseAmount = Money.convert(
                amount, rate.value(), rate.direction(), Currencies.decimals(household.baseCurrency()));

        // Tomorrow allows for people in time zones ahead of the server.
        if (request.date().isBefore(EntryFilter.EARLIEST_DATE)
                || request.date().isAfter(LocalDate.now().plusDays(1))) {
            throw new InvalidInputException("The date must be between 1 January 2000 and today.");
        }

        String note = checkedNote(request.note());
        UUID categoryId = request.categoryId();
        if (categoryId == null && note == null) {
            throw new InvalidInputException("Choose a category or add a note.");
        }
        if (categoryId != null) {
            CategoryKind kind = entryRepository.findCategoryKind(household.householdId(), categoryId)
                    .orElseThrow(() -> new InvalidInputException("Your household has no such category."));
            if (kind != request.type().kind()) {
                throw new InvalidInputException(request.type().kind() == CategoryKind.INCOME
                        ? "This category is not for income."
                        : "This category is not for spendings.");
            }
        }
        if (!entryRepository.hasMember(household.householdId(), request.memberId())) {
            throw new InvalidInputException("Your household has no such member.");
        }
        return new CheckedEntry(
                request.type(), request.memberId(), categoryId, request.date(), amount, request.currency(),
                rate.value(), rate.direction(), baseAmount, note);
    }

    private static ExchangeRate checkedRate(String baseCurrency, EntryRequest request) {
        String rate = request.exchangeRate();
        RateDirection direction = request.rateDirection();
        if (!request.currency().equals(baseCurrency)) {
            if (rate == null || direction == null) {
                throw new InvalidInputException("Enter the exchange rate and its direction.");
            }
            return new ExchangeRate(Money.parseRate(rate), direction);
        }
        boolean isOne = rate == null || Money.parseRate(rate).compareTo(BigDecimal.ONE) == 0;
        if (!isOne || direction == RateDirection.FROM_BASE) {
            throw new InvalidInputException("An entry in " + baseCurrency + " needs no exchange rate.");
        }
        return new ExchangeRate(BigDecimal.ONE, RateDirection.TO_BASE);
    }

    private static @Nullable String checkedNote(@Nullable String note) {
        return note == null || note.isBlank() ? null : Names.checkedNote(note);
    }

    private record ExchangeRate(BigDecimal value, RateDirection direction) {
    }

    /** Also for entries of other households, so that nobody learns that they exist. */
    static class EntryNotFoundException extends RuntimeException {
    }
}
