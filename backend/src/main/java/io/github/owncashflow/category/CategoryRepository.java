package io.github.owncashflow.category;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class CategoryRepository {

    private final JdbcClient jdbcClient;

    CategoryRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Includes archived ones. The oldest comes first, because only clients know the language to sort by. */
    List<Category> findAll(UUID householdId) {
        return jdbcClient.sql("""
                        SELECT id, name, archived
                        FROM category
                        WHERE household_id = :householdId
                        ORDER BY id
                        """)
                .param("householdId", householdId)
                .query(Category.class)
                .list();
    }

    void create(UUID householdId, String name) {
        jdbcClient.sql("INSERT INTO category (household_id, name) VALUES (:householdId, :name)")
                .param("householdId", householdId)
                .param("name", name)
                .update();
    }
}
