package io.github.owncashflow.spending;

import io.github.owncashflow.spending.Spending.SpendingCategory;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/** What a household spent in a range of dates, in its base currency. */
record SpendingSummary(
        BigDecimal total, long count, List<CategoryTotal> byCategory, List<PeriodTotal> overTime) {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /** The totals are those of the spendings that match the filter. */
    static SpendingSummary of(SpendingFilter filter, Interval interval, List<DailyTotal> dailyTotals) {
        BigDecimal total = BigDecimal.ZERO;
        long count = 0;
        // One of the keys can be null, for the spendings without a category.
        Map<@Nullable SpendingCategory, BigDecimal> categories = new LinkedHashMap<>();
        Map<LocalDate, BigDecimal> periods = emptyPeriods(filter, interval);
        for (DailyTotal daily : dailyTotals) {
            total = total.add(daily.amount());
            count += daily.count();
            categories.merge(daily.category(), daily.amount(), BigDecimal::add);
            periods.merge(periodStart(filter, interval, daily.date()), daily.amount(), BigDecimal::add);
        }

        BigDecimal sum = total;
        return new SpendingSummary(
                total,
                count,
                categories.entrySet().stream()
                        .map(entry -> new CategoryTotal(
                                entry.getKey(), entry.getValue(), percentage(entry.getValue(), sum)))
                        // Equal amounts keep the order of the rows.
                        .sorted(Comparator.comparing(CategoryTotal::amount).reversed())
                        .toList(),
                periods.entrySet().stream()
                        .map(entry -> new PeriodTotal(entry.getKey(), entry.getValue()))
                        .toList());
    }

    /** Every period of the range by its start, also those in which nothing was spent. */
    private static Map<LocalDate, BigDecimal> emptyPeriods(SpendingFilter filter, Interval interval) {
        Map<LocalDate, BigDecimal> periods = new LinkedHashMap<>();
        for (LocalDate start = filter.from(); !start.isAfter(filter.to()); start = interval.startOfNext(start)) {
            periods.put(start, BigDecimal.ZERO);
        }
        return periods;
    }

    /** The first period starts with the range, which can be in the middle of a month or year. */
    private static LocalDate periodStart(SpendingFilter filter, Interval interval, LocalDate date) {
        LocalDate start = interval.startOf(date);
        return start.isBefore(filter.from()) ? filter.from() : start;
    }

    /** Rounded half up to one decimal. The total is 0 if all converted amounts were tiny. */
    private static BigDecimal percentage(BigDecimal amount, BigDecimal total) {
        return total.signum() == 0
                ? BigDecimal.ZERO.setScale(1)
                : amount.multiply(HUNDRED).divide(total, 1, RoundingMode.HALF_UP);
    }

    /** The spendings of one day in one category, or without one. */
    record DailyTotal(LocalDate date, @Nullable SpendingCategory category, BigDecimal amount, long count) {
    }

    /** The share is a percentage of the total. */
    record CategoryTotal(@Nullable SpendingCategory category, BigDecimal amount, BigDecimal share) {
    }

    /** The start is the first day that counts. */
    record PeriodTotal(LocalDate start, BigDecimal amount) {
    }

    enum Interval {
        DAY, MONTH, YEAR;

        private LocalDate startOf(LocalDate date) {
            return switch (this) {
                case DAY -> date;
                case MONTH -> date.withDayOfMonth(1);
                case YEAR -> date.withDayOfYear(1);
            };
        }

        private LocalDate startOfNext(LocalDate date) {
            return switch (this) {
                case DAY -> date.plusDays(1);
                case MONTH -> startOf(date).plusMonths(1);
                case YEAR -> startOf(date).plusYears(1);
            };
        }
    }
}
