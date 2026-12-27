package io.github.owncashflow.entry;

import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.entry.Entry.EntryCategory;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.jspecify.annotations.Nullable;

/**
 * The income of a household, its spendings and their difference in each month and year, in its base currency.
 * Only months and years with entries are there, oldest first.
 */
record EntriesByMonth(Totals difference, KindTotals income, KindTotals spendings) {

    static EntriesByMonth of(List<CategoryMonth> categoryMonths) {
        Map<YearMonth, BigDecimal> difference = new TreeMap<>();
        for (CategoryMonth cell : categoryMonths) {
            difference.merge(cell.month(), cell.type().inDifference(cell.amount()), BigDecimal::add);
        }
        return new EntriesByMonth(
                Totals.of(difference),
                KindTotals.of(CategoryKind.INCOME, categoryMonths),
                KindTotals.of(CategoryKind.SPENDING, categoryMonths));
    }

    /** The entries of one type and month in one category, or without one. The amount is not negative. */
    record CategoryMonth(YearMonth month, EntryType type, @Nullable EntryCategory category, BigDecimal amount) {
    }

    /** The largest category comes first. */
    record KindTotals(Totals all, List<CategoryTotals> categories) {

        private static KindTotals of(CategoryKind kind, List<CategoryMonth> categoryMonths) {
            Map<YearMonth, BigDecimal> all = new TreeMap<>();
            // One of the keys can be null, for the entries without a category.
            Map<@Nullable EntryCategory, Map<YearMonth, BigDecimal>> byCategory = new LinkedHashMap<>();
            for (CategoryMonth cell : categoryMonths) {
                if (cell.type().kind() == kind) {
                    BigDecimal amount = cell.type().inTotal(cell.amount());
                    all.merge(cell.month(), amount, BigDecimal::add);
                    byCategory.computeIfAbsent(cell.category(), category -> new TreeMap<>())
                            .merge(cell.month(), amount, BigDecimal::add);
                }
            }
            return new KindTotals(
                    Totals.of(all),
                    byCategory.entrySet().stream()
                            .map(entry -> new CategoryTotals(entry.getKey(), Totals.of(entry.getValue())))
                            // Equal amounts keep the order of the rows.
                            .sorted(Comparator.comparing(
                                    (CategoryTotals category) -> category.totals().total()).reversed())
                            .toList());
        }
    }

    record CategoryTotals(@Nullable EntryCategory category, Totals totals) {
    }

    /** The total of all years, and its parts. */
    record Totals(BigDecimal total, List<YearTotal> years) {

        private static Totals of(Map<YearMonth, BigDecimal> amounts) {
            Map<Integer, List<MonthTotal>> years = new TreeMap<>();
            amounts.forEach((month, amount) -> years.computeIfAbsent(month.getYear(), year -> new ArrayList<>())
                    .add(new MonthTotal(month, amount)));
            return new Totals(
                    amounts.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add),
                    years.entrySet().stream()
                            .map(entry -> new YearTotal(
                                    entry.getKey(),
                                    entry.getValue().stream()
                                            .map(MonthTotal::amount)
                                            .reduce(BigDecimal.ZERO, BigDecimal::add),
                                    entry.getValue()))
                            .toList());
        }
    }

    record YearTotal(int year, BigDecimal amount, List<MonthTotal> months) {
    }

    record MonthTotal(YearMonth month, BigDecimal amount) {
    }
}
