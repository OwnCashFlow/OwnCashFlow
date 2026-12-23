package io.github.owncashflow.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.owncashflow.BackendApplication;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;

/** Starts the whole app, in a schema of its own because the other tests share the default one. */
@ExtendWith(OutputCaptureExtension.class)
class FirstStartTest {

    private static final String SCHEMA = "first_start";
    private static final Pattern OWNER_LOG =
            Pattern.compile("Username: owner Temporary password: ((?:[a-z2-9]{4}-){3}[a-z2-9]{4})\\s");

    private final HttpClient httpClient = HttpClient.newHttpClient();

    @Test
    void anUpdatedInstanceGetsItsOwnerOnceAndKeepsSessionsAcrossARestart(CapturedOutput output) throws Exception {
        createDatabaseOfVersion010();

        String token;
        try (ConfigurableApplicationContext app = start()) {
            Matcher log = OWNER_LOG.matcher(output);
            assertTrue(log.find(), "The owner's password is not in the log");

            assertEquals(401, signIn(app, "not-the-password").statusCode());
            HttpResponse<String> signedIn = signIn(app, log.group(1));
            assertEquals(200, signedIn.statusCode());
            assertTrue(signedIn.body().contains("\"passwordChangeRequired\":true"), signedIn.body());
            token = signedIn.headers().firstValue("X-Auth-Token").orElseThrow();
        }

        try (ConfigurableApplicationContext app = start()) {
            HttpRequest request = HttpRequest.newBuilder(sessionUri(app)).header("X-Auth-Token", token).build();
            assertEquals(200, httpClient.send(request, BodyHandlers.ofString()).statusCode());
        }

        assertEquals(1, OWNER_LOG.matcher(output).results().count());
        assertFalse(output.getAll().contains("not-the-password"));
    }

    private static void createDatabaseOfVersion010() {
        Flyway.configure()
                .dataSource(
                        System.getenv("SPRING_DATASOURCE_URL"),
                        System.getenv("SPRING_DATASOURCE_USERNAME"),
                        System.getenv("SPRING_DATASOURCE_PASSWORD"))
                .defaultSchema(SCHEMA)
                .target("1.1")
                .load()
                .migrate();
    }

    private static ConfigurableApplicationContext start() {
        return SpringApplication.run(
                BackendApplication.class,
                "--server.port=0",
                "--spring.datasource.url=" + System.getenv("SPRING_DATASOURCE_URL") + "?currentSchema=" + SCHEMA,
                "--spring.flyway.default-schema=" + SCHEMA);
    }

    private HttpResponse<String> signIn(ConfigurableApplicationContext app, String password)
            throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder(sessionUri(app))
                .header("Content-Type", "application/json")
                .POST(BodyPublishers.ofString("{\"username\":\"owner\",\"password\":\"" + password + "\"}"))
                .build();
        return httpClient.send(request, BodyHandlers.ofString());
    }

    private static URI sessionUri(ConfigurableApplicationContext app) {
        return URI.create("http://localhost:" + app.getEnvironment().getProperty("local.server.port")
                + "/api/v1/session");
    }
}
