package io.github.owncashflow.user;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/** Adds users with unique names, so that tests can share a database. Import it into a test. */
@TestComponent
public class TestUsers {

    public static final String PASSWORD = "an-invented-password";

    private final JdbcClient jdbcClient;
    /** Made only once, because it is slow on purpose and every test needs users. */
    private final String passwordHash;

    TestUsers(JdbcClient jdbcClient, PasswordEncoder passwordEncoder) {
        this.jdbcClient = jdbcClient;
        this.passwordHash = passwordEncoder.encode(PASSWORD);
    }

    public record TestUser(UUID id, String username) {
    }

    /** A user without a household. */
    public TestUser add(boolean passwordChangeRequired) {
        String username = "user-" + UUID.randomUUID().toString().substring(0, 13);
        UUID id = jdbcClient.sql("""
                        INSERT INTO app_user (username, display_name, password_hash, password_change_required)
                        VALUES (?, 'Alex', ?, ?)
                        RETURNING id
                        """)
                .params(username, passwordHash, passwordChangeRequired)
                .query(UUID.class).single();
        return new TestUser(id, username);
    }

    /** A user who is a member of a new household named "Our home". */
    public TestUser addMember(boolean passwordChangeRequired) {
        return addToNewHousehold("MEMBER", passwordChangeRequired);
    }

    /** The owner of a new household named "Our home". */
    public TestUser addOwner() {
        return addToNewHousehold("OWNER", false);
    }

    /** Another member of the same household, who is not the owner. */
    public TestUser addToHouseholdOf(TestUser user) {
        TestUser added = add(false);
        jdbcClient.sql("""
                        INSERT INTO household_member (household_id, user_id, role)
                        SELECT household_id, ?, 'MEMBER' FROM household_member WHERE user_id = ?
                        """)
                .params(added.id(), user.id())
                .update();
        return added;
    }

    private TestUser addToNewHousehold(String role, boolean passwordChangeRequired) {
        TestUser user = add(passwordChangeRequired);
        jdbcClient.sql("""
                        WITH home AS (
                            INSERT INTO household (name, base_currency) VALUES ('Our home', 'EUR') RETURNING id
                        )
                        INSERT INTO household_member (household_id, user_id, role) SELECT id, ?, ? FROM home
                        """)
                .params(user.id(), role)
                .update();
        return user;
    }

    /** The path of the household of the person signed in, with the ID from the session, as clients read it. */
    public static String householdPath(MockMvc mockMvc, String token) throws Exception {
        String session = mockMvc.perform(get("/api/v1/session").header("X-Auth-Token", token))
                .andReturn().getResponse().getContentAsString();
        return "/api/v1/households/" + JsonPath.read(session, "$.household.id");
    }

    public void deactivate(TestUser user) {
        jdbcClient.sql("UPDATE app_user SET active = FALSE WHERE id = ?").param(user.id()).update();
    }
}
