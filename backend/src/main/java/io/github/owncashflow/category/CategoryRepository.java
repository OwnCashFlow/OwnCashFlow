package io.github.owncashflow.category;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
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

    /** Finds the category with this name in any letter case, also an archived one. */
    Optional<Category> findByName(UUID householdId, String name) {
        return jdbcClient.sql("""
                        SELECT id, name, archived
                        FROM category
                        WHERE household_id = :householdId AND lower(name) = lower(:name)
                        """)
                .param("householdId", householdId)
                .param("name", name)
                .query(Category.class)
                .optional();
    }

    /** Throws a DuplicateKeyException if the household has a category with this name in any letter case. */
    Category create(UUID householdId, String name) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, name)
                        VALUES (:householdId, :name)
                        RETURNING id, name, archived
                        """)
                .param("householdId", householdId)
                .param("name", name)
                .query(Category.class)
                .single();
    }

    /**
     * Keeps the values that are null. Finds nothing if the category belongs to another household. Throws a
     * DuplicateKeyException if another category of the household has this name in any letter case.
     */
    Optional<Category> change(UUID householdId, UUID id, @Nullable String name, @Nullable Boolean archived) {
        return jdbcClient.sql("""
                        UPDATE category
                        SET name = coalesce(:name, name), archived = coalesce(:archived, archived)
                        WHERE household_id = :householdId AND id = :id
                        RETURNING id, name, archived
                        """)
                .param("householdId", householdId)
                .param("id", id)
                .param("name", name)
                .param("archived", archived)
                .query(Category.class)
                .optional();
    }
}
