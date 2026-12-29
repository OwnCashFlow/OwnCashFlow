package io.github.owncashflow.action;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.BackendApplication;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;

/** Starts the whole app with each setting, in a schema of its own because the other tests share the default one. */
@ExtendWith(OutputCaptureExtension.class)
class ActionLogSettingTest {

    private static final String SCHEMA = "action_log_setting";
    private static final String URL = System.getenv("SPRING_DATASOURCE_URL") + "?currentSchema=" + SCHEMA;
    private static final String PASSWORD = "an-invented-password";

    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final JdbcClient database =
            JdbcClient.create(new DriverManagerDataSource(URL, username(), databasePassword()));

    @Test
    void showsWhenTheLogWasTurnedOffAndOnAndRecordsNothingInBetween() throws Exception {
        createDatabaseOfVersion06();

        // The setting is missing, so the log is on.
        try (ConfigurableApplicationContext app = start()) {
            assertEquals(List.of("LOG_TURNED_ON", "LOG_TURNED_ON"), recorded());
            // As if started again without a change.
            app.getBean(ActionLogStart.class).afterSingletonsInstantiated();
            HttpResponse<String> session = signIn(app);
            assertEquals(true, JsonPath.read(session.body(), "$.household.logEnabled"));
            assertEquals(true, JsonPath.read(session.body(), "$.household.logNoticeRequired"));
            assertEquals(List.of("LOG_TURNED_ON", "LOG_TURNED_ON", "SIGNED_IN"), recorded());
        }

        try (ConfigurableApplicationContext app = start("--ACTION_LOG=off")) {
            app.getBean(ActionLogStart.class).afterSingletonsInstantiated();
            HttpResponse<String> session = signIn(app);
            assertEquals(false, JsonPath.read(session.body(), "$.household.logEnabled"));
            assertEquals(false, JsonPath.read(session.body(), "$.household.logNoticeRequired"));
            HttpResponse<String> log = readLog(app, session);
            assertEquals(404, log.statusCode());
            assertEquals("log-off", JsonPath.read(log.body(), "$.code"));
        }

        try (ConfigurableApplicationContext app = start("--ACTION_LOG=on")) {
            HttpResponse<String> log = readLog(app, signIn(app));
            assertEquals(200, log.statusCode());
            // Only the actions of the own household, newest first, without the sign-in while the log was off.
            assertEquals(List.of("SIGNED_IN", "LOG_TURNED_ON", "LOG_TURNED_OFF", "SIGNED_IN", "LOG_TURNED_ON"),
                    JsonPath.read(log.body(), "$.actions[*].type"));
            assertEquals(2, JsonPath.<List<Object>>read(log.body(), "$.actions[*].actor").size());
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"false", "OFF", ""})
    void anyOtherValueStopsTheBackendAndNamesTheSetting(String value, CapturedOutput output) {
        assertThrows(Exception.class, () -> start("--ACTION_LOG=" + value).close());

        assertTrue(output.getAll().contains("ACTION_LOG"), output.getAll());
        assertTrue(output.getAll().contains("It must be \"on\" or \"off\"."), output.getAll());
    }

    /** With an owner, and a second household that must get its own actions. */
    private void createDatabaseOfVersion06() {
        Flyway.configure()
                .dataSource(System.getenv("SPRING_DATASOURCE_URL"), username(), databasePassword())
                .defaultSchema(SCHEMA)
                .target("1.7")
                .load()
                .migrate();
        UUID owner = database.sql("""
                        INSERT INTO app_user (username, display_name, password_hash, password_change_required)
                        VALUES ('owner', 'Sam', ?, FALSE)
                        RETURNING id
                        """)
                .param(PasswordEncoderFactories.createDelegatingPasswordEncoder().encode(PASSWORD))
                .query(UUID.class).single();
        UUID household = addHousehold();
        addHousehold();
        database.sql("INSERT INTO household_member (household_id, user_id, role) VALUES (?, ?, 'OWNER')")
                .params(household, owner)
                .update();
    }

    private UUID addHousehold() {
        return database.sql("INSERT INTO household (name, base_currency) VALUES ('Our home', 'EUR') RETURNING id")
                .query(UUID.class).single();
    }

    /** What the log of both households contains, oldest first. */
    private List<String> recorded() {
        return database.sql("SELECT type FROM action ORDER BY happened_at, id").query(String.class).list();
    }

    private static ConfigurableApplicationContext start(String... properties) {
        String[] arguments = new String[properties.length + 3];
        arguments[0] = "--server.port=0";
        arguments[1] = "--spring.datasource.url=" + URL;
        arguments[2] = "--spring.flyway.default-schema=" + SCHEMA;
        System.arraycopy(properties, 0, arguments, 3, properties.length);
        return SpringApplication.run(BackendApplication.class, arguments);
    }

    private HttpResponse<String> signIn(ConfigurableApplicationContext app) throws Exception {
        HttpResponse<String> answer = send(HttpRequest.newBuilder(uri(app, "/session"))
                .header("Content-Type", "application/json")
                .POST(BodyPublishers.ofString(
                        "{\"username\": \"owner\", \"password\": \"" + PASSWORD + "\"}")));
        assertEquals(200, answer.statusCode());
        return answer;
    }

    private HttpResponse<String> readLog(ConfigurableApplicationContext app, HttpResponse<String> session)
            throws Exception {
        String household = JsonPath.read(session.body(), "$.household.id");
        return send(HttpRequest.newBuilder(uri(app, "/households/" + household + "/actions"))
                .header("X-Auth-Token", session.headers().firstValue("X-Auth-Token").orElseThrow()));
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return httpClient.send(request.build(), BodyHandlers.ofString());
    }

    private static URI uri(ConfigurableApplicationContext app, String path) {
        return URI.create("http://localhost:" + app.getEnvironment().getProperty("local.server.port")
                + "/api/v1" + path);
    }

    private static String username() {
        return System.getenv("SPRING_DATASOURCE_USERNAME");
    }

    private static String databasePassword() {
        return System.getenv("SPRING_DATASOURCE_PASSWORD");
    }
}
