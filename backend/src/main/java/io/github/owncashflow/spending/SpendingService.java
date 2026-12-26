package io.github.owncashflow.spending;

import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import io.github.owncashflow.spending.SpendingRepository.CheckedSpending;
import io.github.owncashflow.spending.SpendingSummary.Interval;
import io.github.owncashflow.user.CurrentUser.Membership;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class SpendingService {

    private static final int RECENT = 20;
    /** Older rates are no useful suggestion. Two years still cover a trip once a year. */
    private static final int YEARS_OF_LAST_RATES = 2;

    private final SpendingRepository spendingRepository;

    SpendingService(SpendingRepository spendingRepository) {
        this.spendingRepository = spendingRepository;
    }

    /** Newest date first. Without a limit, all of them. */
    List<Spending> matching(UUID householdId, SpendingFilter filter, @Nullable Integer limit) {
        if (limit != null && limit < 1) {
            throw new InvalidInputException("The limit must be at least 1.");
        }
        return spendingRepository.findMatching(householdId, filter, limit);
    }

    /** All numbers come from one query, so they match each other. */
    SpendingSummary summary(UUID householdId, SpendingFilter filter, Interval interval) {
        return SpendingSummary.of(filter, interval, spendingRepository.findDailyTotals(householdId, filter));
    }

    /** All numbers come from one query, so they match each other. */
    SpendingsByMonth byMonth(UUID householdId, SpendingFilter filter) {
        return SpendingsByMonth.of(spendingRepository.findMonthlyTotals(householdId, filter));
    }

    /** The last ones entered, newest first, whatever their date. */
    List<Spending> recent(UUID householdId) {
        return spendingRepository.findRecent(householdId, RECENT);
    }

    /** One for each foreign currency of the household's spendings of the last two years. */
    List<LastRate> lastRates(Membership household) {
        return spendingRepository.findLastRates(
                household.householdId(), household.baseCurrency(), LocalDate.now().minusYears(YEARS_OF_LAST_RATES));
    }

    @Transactional
    Spending add(Membership household, SpendingRequest request) {
        UUID id = spendingRepository.create(household.householdId(), checked(household, request, null));
        return spendingRepository.find(household.householdId(), id).orElseThrow();
    }

    Spending find(UUID householdId, UUID id) {
        return spendingRepository.find(householdId, id).orElseThrow(SpendingNotFoundException::new);
    }

    /** Replaces everything. The converted amount is calculated again, from the rate in the request. */
    @Transactional
    Spending change(Membership household, UUID id, SpendingRequest request) {
        Spending previous = find(household.householdId(), id);
        if (!spendingRepository.change(household.householdId(), id, checked(household, request, previous))) {
            // Someone else has just deleted it.
            throw new SpendingNotFoundException();
        }
        return find(household.householdId(), id);
    }

    void delete(UUID householdId, UUID id) {
        if (!spendingRepository.delete(householdId, id)) {
            throw new SpendingNotFoundException();
        }
    }

    /**
     * Archived categories and inactive members are accepted, because an old receipt may need them.
     * A spending being changed, the previous one, may keep its currency and the decimals of its amount.
     */
    private CheckedSpending checked(
            Membership household, SpendingRequest request, @Nullable Spending previous) {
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
        if (request.spentOn().isBefore(SpendingFilter.EARLIEST_DATE)
                || request.spentOn().isAfter(LocalDate.now().plusDays(1))) {
            throw new InvalidInputException("The date must be between 1 January 2000 and today.");
        }

        String note = checkedNote(request.note());
        UUID categoryId = request.categoryId();
        if (categoryId == null && note == null) {
            throw new InvalidInputException("Choose a category or add a note.");
        }
        if (categoryId != null && !spendingRepository.hasCategory(household.householdId(), categoryId)) {
            throw new InvalidInputException("Your household has no such category.");
        }
        if (!spendingRepository.hasMember(household.householdId(), request.paidBy())) {
            throw new InvalidInputException("Your household has no such member.");
        }
        return new CheckedSpending(
                request.paidBy(), categoryId, request.spentOn(), amount, request.currency(),
                rate.value(), rate.direction(), baseAmount, note);
    }

    private static ExchangeRate checkedRate(String baseCurrency, SpendingRequest request) {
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
            throw new InvalidInputException("A spending in " + baseCurrency + " needs no exchange rate.");
        }
        return new ExchangeRate(BigDecimal.ONE, RateDirection.TO_BASE);
    }

    private static @Nullable String checkedNote(@Nullable String note) {
        return note == null || note.isBlank() ? null : Names.checkedNote(note);
    }

    private record ExchangeRate(BigDecimal value, RateDirection direction) {
    }

    /** Also for spendings of other households, so that nobody learns that they exist. */
    static class SpendingNotFoundException extends RuntimeException {
    }
}
