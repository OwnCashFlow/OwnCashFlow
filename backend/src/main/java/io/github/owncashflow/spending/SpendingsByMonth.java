package io.github.owncashflow.spending;

import io.github.owncashflow.spending.Spending.SpendingCategory;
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
 * What a household spent in each month, year and category, in its base currency. Only months and years with
 * spendings are there, oldest first, and the largest category comes first.
 */
record SpendingsByMonth(BigDecimal total, List<YearTotal> years, List<CategoryYears> categories) {

    static SpendingsByMonth of(List<CategoryMonth> categoryMonths) {
        Map<YearMonth, BigDecimal> all = new TreeMap<>();
        // One of the keys can be null, for the spendings without a category.
        Map<@Nullable SpendingCategory, Map<YearMonth, BigDecimal>> byCategory = new LinkedHashMap<>();
        for (CategoryMonth cell : categoryMonths) {
            all.merge(cell.month(), cell.amount(), BigDecimal::add);
            byCategory.computeIfAbsent(cell.category(), category -> new TreeMap<>())
                    .merge(cell.month(), cell.amount(), BigDecimal::add);
        }
        return new SpendingsByMonth(
                sum(all),
                years(all),
                byCategory.entrySet().stream()
                        .map(entry -> new CategoryYears(
                                entry.getKey(), sum(entry.getValue()), years(entry.getValue())))
                        // Equal amounts keep the order of the rows.
                        .sorted(Comparator.comparing(CategoryYears::amount).reversed())
                        .toList());
    }

    private static List<YearTotal> years(Map<YearMonth, BigDecimal> amounts) {
        Map<Integer, List<MonthTotal>> years = new TreeMap<>();
        amounts.forEach((month, amount) -> years.computeIfAbsent(month.getYear(), year -> new ArrayList<>())
                .add(new MonthTotal(month, amount)));
        return years.entrySet().stream()
                .map(entry -> new YearTotal(
                        entry.getKey(),
                        entry.getValue().stream().map(MonthTotal::amount).reduce(BigDecimal.ZERO, BigDecimal::add),
                        entry.getValue()))
                .toList();
    }

    private static BigDecimal sum(Map<YearMonth, BigDecimal> amounts) {
        return amounts.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** The spendings of one month in one category, or without one. */
    record CategoryMonth(YearMonth month, @Nullable SpendingCategory category, BigDecimal amount) {
    }

    record CategoryYears(@Nullable SpendingCategory category, BigDecimal amount, List<YearTotal> years) {
    }

    record YearTotal(int year, BigDecimal amount, List<MonthTotal> months) {
    }

    record MonthTotal(YearMonth month, BigDecimal amount) {
    }
}
