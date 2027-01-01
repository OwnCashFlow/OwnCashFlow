package io.github.owncashflow.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * Nothing listens on the configured port. Flyway is off because it would stop the app from starting.
 * Uses the real server, because MockMvc ignores spring.mvc.publish-request-handled-events.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:postgresql://localhost:1/unreachable",
        "spring.datasource.hikari.connection-timeout=250",
        // Spring keeps this context after the test. The cleanup, which runs every minute, would log a stack trace
        // during another test.
        "spring.session.jdbc.cleanup-cron=-",
        "spring.flyway.enabled=false"
})
class StatusWithoutDatabaseTest {

    @LocalServerPort
    private int port;

    /** Both are replaced, because they need a database when the app starts. */
    @MockitoBean(name = "firstOwner")
    private ApplicationRunner firstOwner;

    @MockitoBean(name = "actionLogStart")
    private SmartInitializingSingleton actionLogStart;

    @Test
    void returns503WithoutInternalDetails() {
        RestTestClient.bindToServer().baseUrl("http://localhost:" + port).build()
                .get().uri("/api/v1/status")
                // The session can't be read either, and must not be needed.
                .header("X-Auth-Token", "any-session")
                .exchange()
                .expectStatus().isEqualTo(HttpStatus.SERVICE_UNAVAILABLE)
                .expectHeader().contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .expectBody().json("""
                        {
                          "title": "Service Unavailable",
                          "status": 503,
                          "detail": "The database is unavailable."
                        }
                        """, JsonCompareMode.STRICT);
    }
}
