package io.github.owncashflow.account;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.owncashflow.BackendApplication;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;

/** Uses schemas of its own, because the default one has many owners from other tests. */
@ExtendWith(OutputCaptureExtension.class)
class OwnerCommandsTest {

    private static final Pattern RESULT = Pattern.compile("Username: owner\\s+Temporary password: (\\S+)");

    @Test
    void resetsOnlyTheOwnerBeforeAndAfterSetupAndRecordsItIfPossible(CapturedOutput output) {
        String url = urlOfSchema("reset_owner");
        JdbcClient database = migrate(url, "reset_owner");
        UUID owner = addUser(database, "owner");
        addSession(database, owner);

        assertEquals(0, run(url));
        assertOwnerWasReset(database, owner, output.getOut());
        assertFalse(output.getOut().contains("log of actions"), output.getOut());

        UUID member = addUser(database, "alex");
        UUID household = addHousehold(database, owner, member);
        database.sql("UPDATE app_user SET password_change_required = FALSE").update();
        addSession(database, owner);
        addSession(database, member);

        int before = output.getOut().length();
        assertEquals(0, run(url));
        assertOwnerWasReset(database, owner, output.getOut().substring(before));

        assertEquals(new Account("unchanged", false), account(database, member));
        assertEquals(1, sessions(database, member));
        assertEquals(List.of("OWNER_PASSWORD_RESET"),
                database.sql("SELECT type FROM action WHERE household_id = ? AND actor_id IS NULL AND subject_id = ?")
                        .params(household, owner).query(String.class).list());
        assertFalse(output.getOut().contains("log of actions"), output.getOut());

        before = output.getOut().length();
        assertEquals(0, run(url, "--ACTION_LOG=off"));
        assertOwnerWasReset(database, owner, output.getOut().substring(before));
        assertEquals(1, database.sql("SELECT count(*) FROM action").query(Integer.class).single());
        assertFalse(output.getOut().contains("log of actions"), output.getOut());

        // As after an update, before the app has been started.
        database.sql("DROP TABLE action").update();
        addSession(database, owner);
        before = output.getOut().length();
        assertEquals(0, run(url));
        assertOwnerWasReset(database, owner, output.getOut().substring(before));
        assertTrue(output.getOut().contains("The log of actions doesn't show this"), output.getOut());
    }

    @Test
    void turnsOffTwoFactorSignInOnlyForTheOwner(CapturedOutput output) {
        String url = urlOfSchema("two_factor_owner");
        JdbcClient database = migrate(url, "two_factor_owner");
        UUID owner = addUser(database, "owner");
        UUID member = addUser(database, "alex");
        UUID household = addHousehold(database, owner, member);
        for (UUID user : List.of(owner, member)) {
            database.sql("INSERT INTO two_factor (user_id, secret, confirmed) VALUES (?, ?, TRUE)")
                    .params(user, new byte[20]).update();
            addSession(database, user);
        }

        assertEquals(0, turnOffTwoFactor(url));

        assertTrue(output.getOut().contains("Two-factor sign-in is now off"), output.getOut());
        assertTrue(output.getOut().contains("Username: owner"), output.getOut());
        assertEquals(List.of(member), database.sql("SELECT user_id FROM two_factor").query(UUID.class).list());
        assertEquals(0, sessions(database, owner));
        assertEquals(1, sessions(database, member));
        assertEquals(new Account("unchanged", false), account(database, owner));

        // Nothing is on any more, but the lost phone may be signed in.
        addSession(database, owner);
        assertEquals(0, turnOffTwoFactor(url));
        assertTrue(output.getOut().contains("Two-factor sign-in was already off"), output.getOut());
        assertEquals(0, sessions(database, owner));
        assertEquals(List.of("OWNER_TWO_FACTOR_TURNED_OFF"),
                database.sql("SELECT type FROM action WHERE household_id = ? AND actor_id IS NULL AND subject_id = ?")
                        .params(household, owner).query(String.class).list());

        // As after an update, before the app has been started.
        database.sql("DROP TABLE recovery_code, two_factor").update();
        addSession(database, owner);
        assertEquals(1, turnOffTwoFactor(url));
        assertTrue(output.getErr().contains("the database has not been updated yet"), output.getErr());
        assertEquals(1, sessions(database, owner));
    }

    @Test
    void reportsThatThereIsNoOwnerAndCreatesNoTables(CapturedOutput output) {
        String url = urlOfSchema("reset_owner_empty");
        connect(url).sql("CREATE SCHEMA reset_owner_empty").update();

        assertEquals(1, run(url));
        assertTrue(output.getErr().contains("There is no owner yet."), output.getErr());
        int before = output.getErr().length();
        assertEquals(1, turnOffTwoFactor(url));
        assertTrue(output.getErr().substring(before).contains("There is no owner yet."), output.getErr());

        List<String> tables = connect(url)
                .sql("SELECT table_name FROM information_schema.tables WHERE table_schema = 'reset_owner_empty'")
                .query(String.class).list();
        assertEquals(List.of(), tables);
    }

    @Test
    void reportsThatTheDatabaseCannotBeReached(CapturedOutput output) {
        String url = "jdbc:postgresql://localhost:1/none";
        assertEquals(1, run(url));
        assertEquals(1, turnOffTwoFactor(url));

        for (String failure : List.of("The password was not reset", "Two-factor sign-in was not turned off")) {
            assertTrue(Pattern.compile(failure + ", because of a problem.*Connection refused")
                    .matcher(output.getErr()).find(), output.getErr());
        }
        assertFalse(output.getAll().contains("\tat "), output.getAll());
    }

    /** In a process of its own, because it ends the JVM. */
    @Test
    void aMistypedCommandDoesNotStartTheApp() throws Exception {
        Process process = new ProcessBuilder(
                        Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                        "-cp", System.getProperty("java.class.path"),
                        BackendApplication.class.getName(), "reset-owner-pasword")
                .redirectErrorStream(true)
                .start();
        try {
            assertTrue(process.waitFor(20, TimeUnit.SECONDS), "The app was started");
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            assertEquals(2, process.exitValue(), output);
            assertTrue(output.contains("Unknown command: reset-owner-pasword. "
                    + "Available: reset-owner-password, turn-off-owner-two-factor"), output);
        } finally {
            process.destroyForcibly();
        }
    }

    private static void assertOwnerWasReset(JdbcClient database, UUID owner, String output) {
        Matcher result = RESULT.matcher(output);
        assertTrue(result.find(), output);
        Account account = account(database, owner);
        assertTrue(PasswordEncoderFactories.createDelegatingPasswordEncoder()
                .matches(result.group(1), account.passwordHash()));
        assertTrue(account.passwordChangeRequired());
        assertEquals(0, sessions(database, owner));
    }

    private static int run(String url, String... properties) {
        return ResetOwnerPasswordCommand.run(
                Stream.concat(Stream.of("--spring.datasource.url=" + url), Stream.of(properties)).toArray(String[]::new));
    }

    private static int turnOffTwoFactor(String url) {
        return TurnOffOwnerTwoFactorCommand.run("--spring.datasource.url=" + url);
    }

    private static JdbcClient migrate(String url, String schema) {
        Flyway.configure()
                .dataSource(url, username(), password())
                .defaultSchema(schema)
                .load()
                .migrate();
        return connect(url);
    }

    private static UUID addHousehold(JdbcClient database, UUID owner, UUID member) {
        UUID household = database.sql("INSERT INTO household (name, base_currency) VALUES ('Our home', 'EUR') RETURNING id")
                .query(UUID.class).single();
        database.sql("INSERT INTO household_member (household_id, user_id, role) VALUES (?, ?, 'OWNER'), (?, ?, 'MEMBER')")
                .params(household, owner, household, member)
                .update();
        return household;
    }

    private static UUID addUser(JdbcClient database, String username) {
        return database.sql("""
                        INSERT INTO app_user (username, display_name, password_hash, password_change_required)
                        VALUES (?, 'Alex', 'unchanged', FALSE)
                        RETURNING id
                        """)
                .param(username)
                .query(UUID.class).single();
    }

    private static void addSession(JdbcClient database, UUID user) {
        database.sql("INSERT INTO spring_session VALUES (?, ?, 0, 0, 0, 0, ?)")
                .params(UUID.randomUUID().toString(), UUID.randomUUID().toString(), user.toString())
                .update();
    }

    private static int sessions(JdbcClient database, UUID user) {
        return database.sql("SELECT count(*) FROM spring_session WHERE principal_name = ?")
                .param(user.toString())
                .query(Integer.class).single();
    }

    private static Account account(JdbcClient database, UUID user) {
        return database.sql("SELECT password_hash, password_change_required FROM app_user WHERE id = ?")
                .param(user)
                .query(Account.class).single();
    }

    private record Account(String passwordHash, boolean passwordChangeRequired) {
    }

    private static JdbcClient connect(String url) {
        return JdbcClient.create(new DriverManagerDataSource(url, username(), password()));
    }

    private static String urlOfSchema(String schema) {
        return System.getenv("SPRING_DATASOURCE_URL") + "?currentSchema=" + schema;
    }

    private static String username() {
        return System.getenv("SPRING_DATASOURCE_USERNAME");
    }

    private static String password() {
        return System.getenv("SPRING_DATASOURCE_PASSWORD");
    }
}
