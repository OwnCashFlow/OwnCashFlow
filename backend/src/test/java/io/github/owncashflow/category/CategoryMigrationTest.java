package io.github.owncashflow.category;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Set;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Uses a schema of its own, because the other tests share the default one. */
class CategoryMigrationTest {

    private static final String SCHEMA = "category_migration";

    @Test
    void olderHouseholdsGetTheStarterCategories() {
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

        flyway.target("1.3").load().migrate();
        jdbcClient.sql("INSERT INTO household (name, base_currency) VALUES ('Our home', 'EUR')").update();
        flyway.target("1.4").load().migrate();

        List<String> names = jdbcClient.sql("""
                        SELECT c.name FROM category c JOIN household h ON h.id = c.household_id
                        WHERE h.name = 'Our home' AND NOT c.archived
                        ORDER BY c.name
                        """)
                .query(String.class).list();
        assertEquals(
                List.of("Clothing", "Eating out", "Education", "Entertainment", "Gifts", "Groceries",
                        "Health", "Household", "Housing", "Pets", "Transport", "Travel"),
                names);

        // One Ukrainian name is enough, and the same name for spendings is no obstacle.
        jdbcClient.sql("""
                        WITH home AS (
                            INSERT INTO household (name, base_currency) VALUES ('Наш дім', 'UAH') RETURNING id
                        )
                        INSERT INTO category (household_id, name)
                        SELECT home.id, category.name
                        FROM home, (VALUES ('Netflix'), ('Подарунки')) AS category (name)
                        """)
                .update();
        flyway.target("1.7").load().migrate();

        assertEquals(
                Set.of("Benefits", "Gifts", "Interest", "Salary", "Sales", "Side job"),
                names(jdbcClient, "Our home", "INCOME"));
        assertEquals(
                Set.of("Соціальні виплати", "Подарунки", "Відсотки", "Зарплата", "Продаж речей", "Підробіток"),
                names(jdbcClient, "Наш дім", "INCOME"));
        // What was there before is for spendings.
        assertEquals(Set.copyOf(names), names(jdbcClient, "Our home", "SPENDING"));
        assertEquals(Set.of("Netflix", "Подарунки"), names(jdbcClient, "Наш дім", "SPENDING"));
    }

    private static Set<String> names(JdbcClient jdbcClient, String household, String kind) {
        return jdbcClient.sql("""
                        SELECT c.name FROM category c JOIN household h ON h.id = c.household_id
                        WHERE h.name = ? AND c.kind = ? AND NOT c.archived
                        """)
                .params(household, kind)
                .query(String.class).set();
    }
}
