package io.github.owncashflow.category;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Uses a schema of its own, because the other tests share the default one. */
class CategoryMigrationTest {

    private static final String SCHEMA = "category_migration";

    @Test
    void aHouseholdFromVersion020GetsTheEnglishStarterCategories() {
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
    }
}
