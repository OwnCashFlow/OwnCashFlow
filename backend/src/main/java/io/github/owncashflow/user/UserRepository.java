package io.github.owncashflow.user;

import io.github.owncashflow.user.CurrentUser.Membership;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    private final JdbcClient jdbcClient;

    UserRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    boolean hasUsers() {
        return jdbcClient.sql("SELECT EXISTS (SELECT 1 FROM app_user)").query(Boolean.class).single();
    }

    /**
     * Adds an active user who has to change the password at the first sign-in, and returns the ID. Throws a
     * DuplicateKeyException if the username is taken.
     */
    public UUID create(String username, String displayName, String passwordHash) {
        return jdbcClient.sql("""
                        INSERT INTO app_user (username, display_name, password_hash, password_change_required)
                        VALUES (:username, :displayName, :passwordHash, TRUE)
                        RETURNING id
                        """)
                .param("username", username)
                .param("displayName", displayName)
                .param("passwordHash", passwordHash)
                .query(UUID.class)
                .single();
    }

    /** Also finds inactive users. The username must be in lower case. */
    public Optional<Credentials> findCredentials(String username) {
        return jdbcClient.sql("SELECT id, password_hash FROM app_user WHERE username = :username")
                .param("username", username)
                .query(Credentials.class)
                .optional();
    }

    /**
     * The owner of the household. Before it is set up, the first account is the only one and will become its owner.
     */
    public Optional<Owner> findOwner() {
        return jdbcClient.sql("""
                        SELECT u.id, u.username, m.household_id
                        FROM app_user u
                        LEFT JOIN household_member m ON m.user_id = u.id
                        WHERE m.role = 'OWNER' OR NOT EXISTS (SELECT 1 FROM household_member)
                        """)
                .query(Owner.class)
                .optional();
    }

    /** Makes other changes of this password wait until the caller's transaction ends. */
    public StoredPassword lockPassword(UUID id) {
        return jdbcClient.sql("""
                        SELECT password_hash AS hash, password_change_required AS change_required
                        FROM app_user
                        WHERE id = :id
                        FOR UPDATE
                        """)
                .param("id", id)
                .query(StoredPassword.class)
                .single();
    }

    /** Stores a password that the user has chosen, so no further change is required. */
    public void changePassword(UUID id, String passwordHash) {
        jdbcClient.sql("""
                        UPDATE app_user
                        SET password_hash = :passwordHash, password_change_required = FALSE
                        WHERE id = :id
                        """)
                .param("id", id)
                .param("passwordHash", passwordHash)
                .update();
    }

    /** Stores a temporary password, which the user has to change at the next sign-in. */
    public void resetPassword(UUID id, String passwordHash) {
        jdbcClient.sql("""
                        UPDATE app_user
                        SET password_hash = :passwordHash, password_change_required = TRUE
                        WHERE id = :id
                        """)
                .param("id", id)
                .param("passwordHash", passwordHash)
                .update();
    }

    /** Inactive users can't sign in, but keep their password. */
    public void setActive(UUID id, boolean active) {
        jdbcClient.sql("UPDATE app_user SET active = :active WHERE id = :id")
                .param("id", id)
                .param("active", active)
                .update();
    }

    /** Makes other changes of this name wait until the caller's transaction ends. */
    public String lockDisplayName(UUID id) {
        return jdbcClient.sql("SELECT display_name FROM app_user WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(String.class)
                .single();
    }

    public void changeDisplayName(UUID id, String displayName) {
        jdbcClient.sql("UPDATE app_user SET display_name = :displayName WHERE id = :id")
                .param("id", id)
                .param("displayName", displayName)
                .update();
    }

    public Optional<CurrentUser> findActive(UUID id) {
        return jdbcClient.sql("""
                        SELECT u.id, u.username, u.display_name, u.password_change_required,
                               h.id AS household_id, h.name AS household_name, h.base_currency, m.role,
                               m.log_notice_confirmed
                        FROM app_user u
                        LEFT JOIN household_member m ON m.user_id = u.id
                        LEFT JOIN household h ON h.id = m.household_id
                        WHERE u.id = :id AND u.active
                        """)
                .param("id", id)
                .query((row, rowNumber) -> new CurrentUser(
                        row.getObject("id", UUID.class),
                        row.getString("username"),
                        row.getString("display_name"),
                        row.getBoolean("password_change_required"),
                        membership(row)))
                .optional();
    }

    private static @Nullable Membership membership(ResultSet row) throws SQLException {
        UUID householdId = row.getObject("household_id", UUID.class);
        if (householdId == null) {
            return null;
        }
        return new Membership(
                householdId,
                row.getString("household_name"),
                row.getString("base_currency"),
                Role.valueOf(row.getString("role")),
                row.getBoolean("log_notice_confirmed"));
    }

    public record Credentials(UUID id, String passwordHash) {
    }

    /** The household is null until it is set up. */
    public record Owner(UUID id, String username, @Nullable UUID householdId) {
    }

    public record StoredPassword(String hash, boolean changeRequired) {
    }
}
