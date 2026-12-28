package io.github.owncashflow.entry;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Uses a schema of its own, because the other tests share the default one. */
class EntryMigrationTest {

    private static final String SCHEMA = "entry_migration";

    @Test
    void theSpendingsFromVersion050KeepEveryValue() {
        FluentConfiguration flyway = Flyway.configure()
                .dataSource(
                        System.getenv("SPRING_DATASOURCE_URL"),
                        System.getenv("SPRING_DATASOURCE_USERNAME"),
                        System.getenv("SPRING_DATASOURCE_PASSWORD"))
                .defaultSchema(SCHEMA);
        JdbcClient jdbcClient = JdbcClient.create(new DriverManagerDataSource(
                System.getenv("SPRING_DATASOURCE_URL") + "?currentSchema=" + SCHEMA,
                System.getenv("SPRING_DATASOURCE_USERNAME"),
                System.getenv("SPRING_DATASOURCE_PASSWORD")));

        flyway.target("1.5").load().migrate();
        addSpendings(jdbcClient);
        List<Map<String, Object>> spendings = jdbcClient.sql("""
                        SELECT id, household_id, paid_by AS member_id, category_id, spent_on AS entry_date, amount,
                               currency, exchange_rate, rate_direction, base_amount, note
                        FROM spending ORDER BY id
                        """)
                .query().listOfRows();
        assertEquals(3, spendings.size());

        flyway.target("1.6").load().migrate();

        assertEquals(spendings, jdbcClient.sql("SELECT * FROM entry ORDER BY id").query().listOfRows());

        flyway.target("1.7").load().migrate();

        assertEquals(spendings, jdbcClient.sql("""
                        SELECT id, household_id, member_id, category_id, entry_date, amount, currency, exchange_rate,
                               rate_direction, base_amount, note
                        FROM entry WHERE type = 'SPENDING' AND kind = 'SPENDING' ORDER BY id
                        """)
                .query().listOfRows());

        List<Map<String, Object>> entries = jdbcClient.sql("SELECT * FROM entry ORDER BY id").query().listOfRows();
        List<Map<String, Object>> members = jdbcClient.sql("""
                        SELECT household_id, user_id, role, FALSE AS log_notice_confirmed FROM household_member
                        """)
                .query().listOfRows();
        assertEquals(1, members.size());

        flyway.target("1.8").load().migrate();

        assertEquals(entries, jdbcClient.sql("SELECT * FROM entry ORDER BY id").query().listOfRows());
        assertEquals(members, jdbcClient.sql("SELECT * FROM household_member").query().listOfRows());
    }

    /** In the base currency, and with a rate in each direction. */
    private static void addSpendings(JdbcClient jdbcClient) {
        jdbcClient.sql("""
                        WITH home AS (
                            INSERT INTO household (name, base_currency) VALUES ('Our home', 'EUR') RETURNING id
                        ), person AS (
                            INSERT INTO app_user (username, display_name, password_hash, password_change_required)
                            VALUES ('alex', 'Alex', 'none', FALSE) RETURNING id
                        ), member AS (
                            INSERT INTO household_member (household_id, user_id, role)
                            SELECT home.id, person.id, 'OWNER' FROM home, person
                        ), food AS (
                            INSERT INTO category (household_id, name) SELECT id, 'Food' FROM home RETURNING id
                        )
                        INSERT INTO spending (household_id, paid_by, category_id, spent_on, amount, currency,
                                              exchange_rate, rate_direction, base_amount, note)
                        SELECT home.id, person.id, CASE WHEN has_category THEN food.id END, spent_on, amount, currency,
                               exchange_rate, rate_direction, base_amount, note
                        FROM home, person, food, (VALUES
                            (TRUE, DATE '2026-12-20', 43.10, 'EUR', 1, 'TO_BASE', 43.10, NULL),
                            (TRUE, DATE '2026-11-30', 1000, 'CZK', 25.30, 'FROM_BASE', 39.53, 'Pizza'),
                            (FALSE, DATE '2000-01-01', 999999999999.999, 'KWD', 0.123456789012, 'TO_BASE',
                             123456789012.00, 'Parcel')
                        ) AS spendings (has_category, spent_on, amount, currency, exchange_rate, rate_direction,
                                        base_amount, note)
                        """)
                .update();
    }
}
