package io.github.owncashflow.household;

import io.github.owncashflow.user.Role;
import java.util.List;
import java.util.Optional;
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

    /** The owner comes first, then the others by name. Reads whether two-factor sign-in is on only for the owner. */
    List<Member> findMembers(UUID householdId, boolean forOwner) {
        return jdbcClient.sql("""
                        SELECT u.id AS user_id, u.username, u.display_name, m.role, u.active,
                               CASE WHEN :forOwner THEN EXISTS (
                                   SELECT 1 FROM two_factor t WHERE t.user_id = u.id AND t.confirmed
                               ) END AS two_factor_enabled
                        FROM household_member m
                        JOIN app_user u ON u.id = m.user_id
                        WHERE m.household_id = :householdId
                        ORDER BY m.role = 'OWNER' DESC, lower(u.display_name), u.username
                        """)
                .param("householdId", householdId)
                .param("forOwner", forOwner)
                .query(Member.class)
                .list();
    }

    /**
     * Nobody else can change the account until the end of the transaction. Finds nobody if the user belongs to
     * another household. For actions of the owner, so it also reads whether two-factor sign-in is on.
     */
    Optional<Member> findLockedMember(UUID householdId, UUID userId) {
        return jdbcClient.sql("""
                        SELECT u.id AS user_id, u.username, u.display_name, m.role, u.active,
                               EXISTS (
                                   SELECT 1 FROM two_factor t WHERE t.user_id = u.id AND t.confirmed
                               ) AS two_factor_enabled
                        FROM household_member m
                        JOIN app_user u ON u.id = m.user_id
                        WHERE m.household_id = :householdId AND m.user_id = :userId
                        FOR UPDATE OF u
                        """)
                .param("householdId", householdId)
                .param("userId", userId)
                .query(Member.class)
                .optional();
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

    /** The member has read that the owner sees the log of actions. */
    void confirmLogNotice(UUID householdId, UUID userId) {
        jdbcClient.sql("""
                        UPDATE household_member SET log_notice_confirmed = TRUE
                        WHERE household_id = :householdId AND user_id = :userId
                        """)
                .param("householdId", householdId)
                .param("userId", userId)
                .update();
    }
}
