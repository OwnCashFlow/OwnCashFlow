package io.github.owncashflow.entry;

import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.entry.Entry.EntryCategory;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/** The income of a household, its spendings and their difference in a range of dates, in its base currency. */
record EntrySummary(long count, BigDecimal difference, KindSummary income, KindSummary spendings) {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /** The totals are those of the entries that match the filter. Without an interval, there are none over time. */
    static EntrySummary of(EntryFilter filter, @Nullable Interval interval, List<DailyTotal> dailyTotals) {
        KindSummary income = KindSummary.of(CategoryKind.INCOME, filter, interval, dailyTotals);
        KindSummary spendings = KindSummary.of(CategoryKind.SPENDING, filter, interval, dailyTotals);
        return new EntrySummary(
                income.count() + spendings.count(),
                dailyTotals.stream()
                        .map(daily -> daily.type().inDifference(daily.amount()))
                        .reduce(BigDecimal.ZERO, BigDecimal::add),
                income,
                spendings);
    }

    /** The entries of one type and day in one category, or without one. The amount is not negative. */
    record DailyTotal(
            LocalDate date, EntryType type, @Nullable EntryCategory category, BigDecimal amount, long count) {
    }

    /** The largest category comes first. */
    record KindSummary(
            BigDecimal total, long count, List<CategoryTotal> byCategory, @Nullable List<PeriodTotal> overTime) {

        private static KindSummary of(
                CategoryKind kind, EntryFilter filter, @Nullable Interval interval, List<DailyTotal> dailyTotals) {
            BigDecimal total = BigDecimal.ZERO;
            long count = 0;
            // One of the keys can be null, for the entries without a category.
            Map<@Nullable EntryCategory, BigDecimal> categories = new LinkedHashMap<>();
            Map<LocalDate, BigDecimal> periods = interval == null ? Map.of() : emptyPeriods(filter, interval);
            for (DailyTotal daily : dailyTotals) {
                if (daily.type().kind() != kind) {
                    continue;
                }
                BigDecimal amount = daily.type().inTotal(daily.amount());
                total = total.add(amount);
                count += daily.count();
                categories.merge(daily.category(), amount, BigDecimal::add);
                if (interval != null) {
                    periods.merge(periodStart(filter, interval, daily.date()), amount, BigDecimal::add);
                }
            }

            BigDecimal sumOfPositive = categories.values().stream()
                    .filter(amount -> amount.signum() > 0)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            return new KindSummary(
                    total,
                    count,
                    categories.entrySet().stream()
                            .map(entry -> new CategoryTotal(
                                    entry.getKey(), entry.getValue(), share(entry.getValue(), sumOfPositive)))
                            // Equal amounts keep the order of the rows.
                            .sorted(Comparator.comparing(CategoryTotal::amount).reversed())
                            .toList(),
                    interval == null ? null : periods.entrySet().stream()
                            .map(entry -> new PeriodTotal(entry.getKey(), entry.getValue()))
                            .toList());
        }
    }

    /** Every period of the range by its start, also those without entries. */
    private static Map<LocalDate, BigDecimal> emptyPeriods(EntryFilter filter, Interval interval) {
        Map<LocalDate, BigDecimal> periods = new LinkedHashMap<>();
        for (LocalDate start = filter.from(); !start.isAfter(filter.to()); start = interval.startOfNext(start)) {
            periods.put(start, BigDecimal.ZERO);
        }
        return periods;
    }

    /** The first period starts with the range, which can be in the middle of a month or year. */
    private static LocalDate periodStart(EntryFilter filter, Interval interval, LocalDate date) {
        LocalDate start = interval.startOf(date);
        return start.isBefore(filter.from()) ? filter.from() : start;
    }

    /** Rounded half up to one decimal. */
    private static @Nullable BigDecimal share(BigDecimal amount, BigDecimal sumOfPositive) {
        return amount.signum() > 0
                ? amount.multiply(HUNDRED).divide(sumOfPositive, 1, RoundingMode.HALF_UP)
                : null;
    }

    /**
     * The share is a percentage of the sum of all positive categories. A category of zero or less, such as after a
     * refund, has none.
     */
    record CategoryTotal(@Nullable EntryCategory category, BigDecimal amount, @Nullable BigDecimal share) {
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
