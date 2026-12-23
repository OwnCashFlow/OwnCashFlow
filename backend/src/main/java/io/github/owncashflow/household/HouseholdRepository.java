package io.github.owncashflow.household;

import io.github.owncashflow.user.Role;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class HouseholdRepository {

    private final JdbcClient jdbcClient;

    HouseholdRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Returns the ID of the new household, which has no members yet. */
    UUID create(String name, String baseCurrency) {
        return jdbcClient.sql("""
                        INSERT INTO household (name, base_currency)
                        VALUES (:name, :baseCurrency)
                        RETURNING id
                        """)
                .param("name", name)
                .param("baseCurrency", baseCurrency)
                .query(UUID.class)
                .single();
    }

    /** The owner comes first, then the others by name. */
    List<Member> findMembers(UUID householdId) {
        return jdbcClient.sql("""
                        SELECT u.id AS user_id, u.username, u.display_name, m.role, u.active
                        FROM household_member m
                        JOIN app_user u ON u.id = m.user_id
                        WHERE m.household_id = :householdId
                        ORDER BY m.role = 'OWNER' DESC, lower(u.display_name), u.username
                        """)
                .param("householdId", householdId)
                .query(Member.class)
                .list();
    }

    /** Throws a DuplicateKeyException if the user already belongs to a household. */
    void addMember(UUID householdId, UUID userId, Role role) {
        jdbcClient.sql("""
                        INSERT INTO household_member (household_id, user_id, role)
                        VALUES (:householdId, :userId, :role)
                        """)
                .param("householdId", householdId)
                .param("userId", userId)
                .param("role", role.name())
                .update();
    }
}
