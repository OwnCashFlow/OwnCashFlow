package io.github.owncashflow.spending;

import io.github.owncashflow.spending.Spending.SpendingCategory;
import io.github.owncashflow.spending.Spending.SpendingPayer;
import io.github.owncashflow.spending.SpendingSummary.DailyTotal;
import io.github.owncashflow.spending.SpendingsByMonth.CategoryMonth;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
import org.springframework.stereotype.Repository;

@Repository
class SpendingRepository {

    private static final String SELECT = """
            SELECT s.id, s.spent_on, s.amount, s.currency, s.exchange_rate, s.rate_direction, s.base_amount, s.note,
                   s.category_id, c.name AS category_name, s.paid_by, u.display_name AS payer_name
            FROM spending s
            JOIN app_user u ON u.id = s.paid_by
            LEFT JOIN category c ON c.id = s.category_id
            WHERE s.household_id = :householdId
            """;

    private final JdbcClient jdbcClient;

    SpendingRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Finds nothing if the spending belongs to another household. */
    Optional<Spending> find(UUID householdId, UUID id) {
        return jdbcClient.sql(SELECT + "AND s.id = :id")
                .param("householdId", householdId)
                .param("id", id)
                .query(SpendingRepository::spending)
                .optional();
    }

    /** By date, newest first. On the same day, the last one created comes first. Without a limit, all of them. */
    List<Spending> findMatching(UUID householdId, SpendingFilter filter, @Nullable Integer limit) {
        StatementSpec statement = jdbcClient.sql(SELECT + conditions(filter)
                        + "ORDER BY s.spent_on DESC, s.id DESC" + (limit == null ? "" : " LIMIT :limit"))
                .param("householdId", householdId)
                .param("from", filter.from())
                .param("to", filter.to())
                .param("categoryIds", filter.categoryIds())
                .param("paidBy", filter.paidBy())
                .param("limit", limit);
        return statement.query(SpendingRepository::spending).list();
    }

    /** What matches the filter, added up in the base currency by day and category. Categories are in creation order. */
    List<DailyTotal> findDailyTotals(UUID householdId, SpendingFilter filter) {
        return jdbcClient.sql("""
                        SELECT s.spent_on, c.id AS category_id, c.name AS category_name,
                               sum(s.base_amount) AS amount, count(*) AS count
                        FROM spending s
                        LEFT JOIN category c ON c.id = s.category_id
                        WHERE s.household_id = :householdId
                        """ + conditions(filter) + "GROUP BY s.spent_on, c.id ORDER BY c.id, s.spent_on")
                .param("householdId", householdId)
                .param("from", filter.from())
                .param("to", filter.to())
                .param("categoryIds", filter.categoryIds())
                .param("paidBy", filter.paidBy())
                .query((row, rowNumber) -> new DailyTotal(
                        row.getObject("spent_on", LocalDate.class),
                        category(row),
                        row.getBigDecimal("amount"),
                        row.getLong("count")))
                .list();
    }

    /** What matches the filter, added up in the base currency by month and category. Categories are in creation order. */
    List<CategoryMonth> findMonthlyTotals(UUID householdId, SpendingFilter filter) {
        return jdbcClient.sql("""
                        SELECT date_trunc('month', s.spent_on::timestamp)::date AS month,
                               c.id AS category_id, c.name AS category_name, sum(s.base_amount) AS amount
                        FROM spending s
                        LEFT JOIN category c ON c.id = s.category_id
                        WHERE s.household_id = :householdId
                        """ + conditions(filter) + "GROUP BY month, c.id ORDER BY c.id, month")
                .param("householdId", householdId)
                .param("from", filter.from())
                .param("to", filter.to())
                .param("categoryIds", filter.categoryIds())
                .param("paidBy", filter.paidBy())
                .query((row, rowNumber) -> new CategoryMonth(
                        YearMonth.from(row.getObject("month", LocalDate.class)),
                        category(row),
                        row.getBigDecimal("amount")))
                .list();
    }

    /** Only the groups in use, because SQL has no empty list. The values stay parameters. */
    private static String conditions(SpendingFilter filter) {
        String conditions = "AND s.spent_on BETWEEN :from AND :to\n";
        if (!filter.categoryIds().isEmpty()) {
            conditions += filter.withoutCategory()
                    ? "AND (s.category_id IN (:categoryIds) OR s.category_id IS NULL)\n"
                    : "AND s.category_id IN (:categoryIds)\n";
        } else if (filter.withoutCategory()) {
            conditions += "AND s.category_id IS NULL\n";
        }
        if (!filter.paidBy().isEmpty()) {
            conditions += "AND s.paid_by IN (:paidBy)\n";
        }
        return conditions;
    }

    /** The last ones created come first, because the IDs are in creation order. */
    List<Spending> findRecent(UUID householdId, int limit) {
        return jdbcClient.sql(SELECT + "ORDER BY s.id DESC LIMIT :limit")
                .param("householdId", householdId)
                .param("limit", limit)
                .query(SpendingRepository::spending)
                .list();
    }

    /** By the latest date for each currency but the base currency. On the same day, the last one created counts. */
    List<LastRate> findLastRates(UUID householdId, String baseCurrency, LocalDate since) {
        return jdbcClient.sql("""
                        SELECT DISTINCT ON (currency) currency, exchange_rate, rate_direction, spent_on
                        FROM spending
                        WHERE household_id = :householdId AND spent_on >= :since AND currency <> :baseCurrency
                        ORDER BY currency, spent_on DESC, id DESC
                        """)
                .param("householdId", householdId)
                .param("baseCurrency", baseCurrency)
                .param("since", since)
                .query((row, rowNumber) -> new LastRate(
                        row.getString("currency"),
                        row.getBigDecimal("exchange_rate"),
                        RateDirection.valueOf(row.getString("rate_direction")),
                        row.getObject("spent_on", LocalDate.class)))
                .list();
    }

    /** Returns the ID. The database refuses a category or payer of another household. */
    UUID create(UUID householdId, CheckedSpending spending) {
        return withValues(jdbcClient.sql("""
                        INSERT INTO spending (household_id, paid_by, category_id, spent_on, amount, currency,
                                              exchange_rate, rate_direction, base_amount, note)
                        VALUES (:householdId, :paidBy, :categoryId, :spentOn, :amount, :currency,
                                :exchangeRate, :rateDirection, :baseAmount, :note)
                        RETURNING id
                        """), spending)
                .param("householdId", householdId)
                .query(UUID.class)
                .single();
    }

    /** Replaces everything but the ID. Returns false if the household has no such spending. */
    boolean change(UUID householdId, UUID id, CheckedSpending spending) {
        return withValues(jdbcClient.sql("""
                        UPDATE spending
                        SET paid_by = :paidBy, category_id = :categoryId, spent_on = :spentOn, amount = :amount,
                            currency = :currency, exchange_rate = :exchangeRate, rate_direction = :rateDirection,
                            base_amount = :baseAmount, note = :note
                        WHERE household_id = :householdId AND id = :id
                        """), spending)
                .param("householdId", householdId)
                .param("id", id)
                .update() == 1;
    }

    /** Returns false if the household has no such spending. */
    boolean delete(UUID householdId, UUID id) {
        return jdbcClient.sql("DELETE FROM spending WHERE household_id = :householdId AND id = :id")
                .param("householdId", householdId)
                .param("id", id)
                .update() == 1;
    }

    private static StatementSpec withValues(StatementSpec statement, CheckedSpending spending) {
        return statement
                .param("paidBy", spending.paidBy())
                .param("categoryId", spending.categoryId())
                .param("spentOn", spending.spentOn())
                .param("amount", spending.amount())
                .param("currency", spending.currency())
                .param("exchangeRate", spending.exchangeRate())
                .param("rateDirection", spending.rateDirection().name())
                .param("baseAmount", spending.baseAmount())
                .param("note", spending.note());
    }

    /** Also finds archived categories. */
    boolean hasCategory(UUID householdId, UUID categoryId) {
        return jdbcClient.sql("""
                        SELECT EXISTS (SELECT 1 FROM category WHERE household_id = :householdId AND id = :categoryId)
                        """)
                .param("householdId", householdId)
                .param("categoryId", categoryId)
                .query(Boolean.class)
                .single();
    }

    /** Also finds inactive members. */
    boolean hasMember(UUID householdId, UUID userId) {
        return jdbcClient.sql("""
                        SELECT EXISTS (
                            SELECT 1 FROM household_member WHERE household_id = :householdId AND user_id = :userId
                        )
                        """)
                .param("householdId", householdId)
                .param("userId", userId)
                .query(Boolean.class)
                .single();
    }

    private static Spending spending(ResultSet row, int rowNumber) throws SQLException {
        return new Spending(
                row.getObject("id", UUID.class),
                row.getObject("spent_on", LocalDate.class),
                row.getBigDecimal("amount"),
                row.getString("currency"),
                row.getBigDecimal("exchange_rate"),
                RateDirection.valueOf(row.getString("rate_direction")),
                row.getBigDecimal("base_amount"),
                category(row),
                new SpendingPayer(row.getObject("paid_by", UUID.class), row.getString("payer_name")),
                row.getString("note"));
    }

    private static @Nullable SpendingCategory category(ResultSet row) throws SQLException {
        UUID id = row.getObject("category_id", UUID.class);
        return id == null ? null : new SpendingCategory(id, row.getString("category_name"));
    }

    /** The values of a new or changed spending, which follow all rules. */
    record CheckedSpending(
            UUID paidBy,
            @Nullable UUID categoryId,
            LocalDate spentOn,
            BigDecimal amount,
            String currency,
            BigDecimal exchangeRate,
            RateDirection rateDirection,
            BigDecimal baseAmount,
            @Nullable String note) {
    }
}
