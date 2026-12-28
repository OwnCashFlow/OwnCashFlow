package io.github.owncashflow.entry;

import io.github.owncashflow.category.CategoryKind;
import io.github.owncashflow.entry.EntriesByMonth.CategoryMonth;
import io.github.owncashflow.entry.Entry.EntryCategory;
import io.github.owncashflow.entry.Entry.EntryMember;
import io.github.owncashflow.entry.EntrySummary.DailyTotal;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class EntryRepository {

    private static final String SELECT = """
            SELECT e.id, e.type, e.entry_date, e.amount, e.currency, e.exchange_rate, e.rate_direction, e.base_amount,
                   e.note, e.category_id, c.name AS category_name, e.member_id, u.display_name AS member_name
            FROM entry e
            JOIN app_user u ON u.id = e.member_id
            LEFT JOIN category c ON c.id = e.category_id
            WHERE e.household_id = :householdId
            """;

    private final JdbcClient jdbcClient;

    EntryRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Finds nothing if the entry belongs to another household. */
    Optional<Entry> find(UUID householdId, UUID id) {
        return jdbcClient.sql(SELECT + "AND e.id = :id")
                .param("householdId", householdId)
                .param("id", id)
                .query(EntryRepository::entry)
                .optional();
    }

    /**
     * Makes other changes of the entry wait until the end of the transaction. Returns false if the household has no
     * such entry. Read the entry only afterwards: a query that waits for the lock and joins the names in one go would
     * look up the category and member from before the wait.
     */
    boolean lock(UUID householdId, UUID id) {
        return jdbcClient.sql("SELECT id FROM entry WHERE household_id = :householdId AND id = :id FOR UPDATE")
                .param("householdId", householdId)
                .param("id", id)
                .query(UUID.class)
                .optional()
                .isPresent();
    }

    /** By date, newest first. On the same day, the last one created comes first. Without a limit, all of them. */
    List<Entry> findMatching(UUID householdId, EntryFilter filter, @Nullable Integer limit) {
        String order = "ORDER BY e.entry_date DESC, e.id DESC" + (limit == null ? "" : " LIMIT :limit");
        return filtered(SELECT, order, householdId, filter)
                .param("limit", limit)
                .query(EntryRepository::entry)
                .list();
    }

    /**
     * What matches the filter, added up in the base currency by day, type and category. Refunds are not subtracted.
     * Categories are in creation order.
     */
    List<DailyTotal> findDailyTotals(UUID householdId, EntryFilter filter) {
        return filtered("""
                        SELECT e.entry_date, e.type, c.id AS category_id, c.name AS category_name,
                               sum(e.base_amount) AS amount, count(*) AS count
                        FROM entry e
                        LEFT JOIN category c ON c.id = e.category_id
                        WHERE e.household_id = :householdId
                        """, "GROUP BY e.entry_date, e.type, c.id ORDER BY c.id, e.entry_date", householdId, filter)
                .query((row, rowNumber) -> new DailyTotal(
                        row.getObject("entry_date", LocalDate.class),
                        type(row),
                        category(row),
                        row.getBigDecimal("amount"),
                        row.getLong("count")))
                .list();
    }

    /**
     * What matches the filter, added up in the base currency by month, type and category. Refunds are not subtracted.
     * Categories are in creation order.
     */
    List<CategoryMonth> findMonthlyTotals(UUID householdId, EntryFilter filter) {
        return filtered("""
                        SELECT date_trunc('month', e.entry_date::timestamp)::date AS month, e.type,
                               c.id AS category_id, c.name AS category_name, sum(e.base_amount) AS amount
                        FROM entry e
                        LEFT JOIN category c ON c.id = e.category_id
                        WHERE e.household_id = :householdId
                        """, "GROUP BY month, e.type, c.id ORDER BY c.id, month", householdId, filter)
                .query((row, rowNumber) -> new CategoryMonth(
                        YearMonth.from(row.getObject("month", LocalDate.class)),
                        type(row),
                        category(row),
                        row.getBigDecimal("amount")))
                .list();
    }

    /** Puts the conditions of the filter between the two parts, of which the first ends in its WHERE clause. */
    private StatementSpec filtered(String select, String groupOrOrder, UUID householdId, EntryFilter filter) {
        return jdbcClient.sql(select + conditions(filter) + groupOrOrder)
                .param("householdId", householdId)
                .param("from", filter.from())
                .param("to", filter.to())
                .param("kind", filter.kind() == null ? null : filter.kind().name())
                .param("categoryIds", filter.categoryIds())
                .param("memberIds", filter.memberIds())
                .param("note", filter.note());
    }

    /** Only the groups in use, because SQL has no empty list. The values stay parameters. */
    private static String conditions(EntryFilter filter) {
        String conditions = "AND e.entry_date BETWEEN :from AND :to\n";
        if (filter.kind() != null) {
            conditions += "AND e.kind = :kind\n";
        }
        if (!filter.categoryIds().isEmpty()) {
            conditions += filter.withoutCategory()
                    ? "AND (e.category_id IN (:categoryIds) OR e.category_id IS NULL)\n"
                    : "AND e.category_id IN (:categoryIds)\n";
        } else if (filter.withoutCategory()) {
            conditions += "AND e.category_id IS NULL\n";
        }
        if (!filter.memberIds().isEmpty()) {
            conditions += "AND e.member_id IN (:memberIds)\n";
        }
        if (filter.note() != null) {
            // Unlike LIKE, it takes every character as it is.
            conditions += "AND strpos(" + comparable("e.note") + ", " + comparable(":note") + ") > 0\n";
        }
        return conditions;
    }

    /** SQL for a text in lower case, with the same character for every kind of apostrophe that people type. */
    private static String comparable(String sql) {
        return "translate(lower(" + sql + "), '’ʼ‘`´', '''''''''''')";
    }

    /** The last ones created come first, because the IDs are in creation order. */
    List<Entry> findRecent(UUID householdId, int limit) {
        return jdbcClient.sql(SELECT + "ORDER BY e.id DESC LIMIT :limit")
                .param("householdId", householdId)
                .param("limit", limit)
                .query(EntryRepository::entry)
                .list();
    }

    /** By the latest date for each currency but the base currency. On the same day, the last one created counts. */
    List<LastRate> findLastRates(UUID householdId, String baseCurrency, LocalDate since) {
        return jdbcClient.sql("""
                        SELECT DISTINCT ON (currency) currency, exchange_rate, rate_direction, entry_date
                        FROM entry
                        WHERE household_id = :householdId AND entry_date >= :since AND currency <> :baseCurrency
                        ORDER BY currency, entry_date DESC, id DESC
                        """)
                .param("householdId", householdId)
                .param("baseCurrency", baseCurrency)
                .param("since", since)
                .query((row, rowNumber) -> new LastRate(
                        row.getString("currency"),
                        row.getBigDecimal("exchange_rate"),
                        RateDirection.valueOf(row.getString("rate_direction")),
                        row.getObject("entry_date", LocalDate.class)))
                .list();
    }

    /**
     * Saves an entry and returns its ID. The database refuses a category or member of another household, and a
     * category of the wrong kind.
     */
    UUID create(UUID householdId, CheckedEntry entry) {
        return withValues(jdbcClient.sql("""
                        INSERT INTO entry (household_id, type, member_id, category_id, entry_date, amount, currency,
                                           exchange_rate, rate_direction, base_amount, note)
                        VALUES (:householdId, :type, :memberId, :categoryId, :date, :amount, :currency,
                                :exchangeRate, :rateDirection, :baseAmount, :note)
                        RETURNING id
                        """), entry)
                .param("householdId", householdId)
                .query(UUID.class)
                .single();
    }

    /** Replaces everything but the ID. */
    void change(UUID householdId, UUID id, CheckedEntry entry) {
        withValues(jdbcClient.sql("""
                        UPDATE entry
                        SET type = :type, member_id = :memberId, category_id = :categoryId, entry_date = :date,
                            amount = :amount, currency = :currency, exchange_rate = :exchangeRate,
                            rate_direction = :rateDirection, base_amount = :baseAmount, note = :note
                        WHERE household_id = :householdId AND id = :id
                        """), entry)
                .param("householdId", householdId)
                .param("id", id)
                .update();
    }

    void delete(UUID householdId, UUID id) {
        jdbcClient.sql("DELETE FROM entry WHERE household_id = :householdId AND id = :id")
                .param("householdId", householdId)
                .param("id", id)
                .update();
    }

    private static StatementSpec withValues(StatementSpec statement, CheckedEntry entry) {
        return statement
                .param("type", entry.type().name())
                .param("memberId", entry.memberId())
                .param("categoryId", entry.categoryId())
                .param("date", entry.date())
                .param("amount", entry.amount())
                .param("currency", entry.currency())
                .param("exchangeRate", entry.exchangeRate())
                .param("rateDirection", entry.rateDirection().name())
                .param("baseAmount", entry.baseAmount())
                .param("note", entry.note());
    }

    /** Also for archived categories. Finds nothing if the category belongs to another household. */
    Optional<CategoryKind> findCategoryKind(UUID householdId, UUID categoryId) {
        return jdbcClient.sql("SELECT kind FROM category WHERE household_id = :householdId AND id = :categoryId")
                .param("householdId", householdId)
                .param("categoryId", categoryId)
                .query((row, rowNumber) -> CategoryKind.valueOf(row.getString("kind")))
                .optional();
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

    private static Entry entry(ResultSet row, int rowNumber) throws SQLException {
        return new Entry(
                row.getObject("id", UUID.class),
                type(row),
                row.getObject("entry_date", LocalDate.class),
                row.getBigDecimal("amount"),
                row.getString("currency"),
                row.getBigDecimal("exchange_rate"),
                RateDirection.valueOf(row.getString("rate_direction")),
                row.getBigDecimal("base_amount"),
                category(row),
                new EntryMember(row.getObject("member_id", UUID.class), row.getString("member_name")),
                row.getString("note"));
    }

    private static EntryType type(ResultSet row) throws SQLException {
        return EntryType.valueOf(row.getString("type"));
    }

    private static @Nullable EntryCategory category(ResultSet row) throws SQLException {
        UUID id = row.getObject("category_id", UUID.class);
        return id == null ? null : new EntryCategory(id, row.getString("category_name"));
    }

    /** The values of a new or changed entry, which follow all rules. */
    record CheckedEntry(
            EntryType type,
            UUID memberId,
            @Nullable UUID categoryId,
            LocalDate date,
            BigDecimal amount,
            String currency,
            BigDecimal exchangeRate,
            RateDirection rateDirection,
            BigDecimal baseAmount,
            @Nullable String note) {
    }
}
