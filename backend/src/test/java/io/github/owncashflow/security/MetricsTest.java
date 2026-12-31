package io.github.owncashflow.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.owncashflow.twofactor.TestCodes;
import io.github.owncashflow.twofactor.Totp;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.EntityExchangeResult;
import org.springframework.test.web.servlet.client.RestTestClient;

/** Uses the real server, because the metrics have a port of their own. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = {
        "METRICS_TOKEN=" + MetricsTest.TOKEN,
        "management.server.port=0",
        // Spring Boot turns it off in tests.
        "management.prometheus.metrics.export.enabled=true"
})
@Import(TestUsers.class)
class MetricsTest {

    static final String TOKEN = "an-invented-token-of-36-characters-x";

    private static final String METRICS = "/actuator/prometheus";
    private static final Pattern SIGN_INS =
            Pattern.compile("^owncashflow_sign_ins_total\\{result=\"(\\w+)\"} (\\d+)", Pattern.MULTILINE);

    @LocalServerPort
    private int appPort;

    @LocalManagementPort
    private int metricsPort;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private TwoFactorRepository twoFactorRepository;

    @Test
    void onlyTheTokenOpensTheMetricsAndOnlyOnTheirOwnPort() {
        String session = signIn(testUsers.addOwner().username(), TestUsers.PASSWORD, null)
                .getResponseHeaders().getFirst("X-Auth-Token");

        assertEquals(HttpStatus.OK, get(metricsPort, METRICS, "Bearer " + TOKEN, null).getStatus());
        for (String authorization : new String[] {null, "Bearer ", "Bearer " + TOKEN + "x", TOKEN}) {
            assertEquals(HttpStatus.UNAUTHORIZED, get(metricsPort, METRICS, authorization, session).getStatus());
        }

        assertEquals(HttpStatus.UNAUTHORIZED, get(appPort, METRICS, "Bearer " + TOKEN, null).getStatus());
        assertEquals(HttpStatus.NOT_FOUND, get(appPort, METRICS, "Bearer " + TOKEN, session).getStatus());
        // The token opens nothing else.
        assertEquals(HttpStatus.UNAUTHORIZED,
                get(appPort, "/api/v1/session", "Bearer " + TOKEN, null).getStatus());
    }

    @Test
    void countsEachResultOfASignIn() {
        TestUser user = testUsers.addMember(false);
        byte[] secret = Totp.newSecret();
        twoFactorRepository.start(user.id(), secret);
        twoFactorRepository.confirm(user.id(), 0);
        Map<String, Integer> before = signIns();
        assertEquals(List.of("blocked", "success", "wrong_code", "wrong_password"), List.copyOf(before.keySet()));

        signIn(user.username(), TestUsers.PASSWORD, null);
        assertEquals(before, signIns());

        signIn(user.username(), TestUsers.PASSWORD, TestCodes.current(Totp.base32(secret)));
        for (int i = 0; i < 11; i++) {
            signIn(user.username(), TestUsers.PASSWORD, TestCodes.WRONG);
        }
        for (int i = 0; i < 12; i++) {
            signIn("nobody-has-this-name", "a-wrong-password", null);
        }

        Map<String, Integer> added = signIns();
        added.replaceAll((result, count) -> count - before.get(result));
        // The eleventh wrong code and the last two wrong passwords are blocked.
        assertEquals(Map.of("success", 1, "wrong_code", 10, "wrong_password", 10, "blocked", 3), added);
    }

    @Test
    void containsNothingAboutPeopleAndTheirEntries() {
        TestUser user = testUsers.addOwner();
        String session = signIn(user.username(), TestUsers.PASSWORD, null)
                .getResponseHeaders().getFirst("X-Auth-Token");
        String householdId = new String(get(appPort, "/api/v1/session", null, session).getResponseBody())
                .replaceAll(".*\"household\":\\{\"id\":\"([^\"]+)\".*", "$1");
        String entries = "/api/v1/households/" + householdId + "/entries";
        assertEquals(HttpStatus.OK, get(appPort, entries + "?search=searched-text", null, session).getStatus());
        get(appPort, "/an-unknown-address", null, session);

        String metrics = metrics();

        assertTrue(metrics.contains("uri=\"/api/v1/households/{householdId}/entries\""), metrics);
        for (String secret : List.of(user.username(), user.id().toString(), householdId, "searched-text",
                "an-unknown-address", "Our home", "Alex")) {
            assertFalse(metrics.contains(secret), secret);
        }
        assertFalse(metrics.contains("spring_security"), metrics);
    }

    private Map<String, Integer> signIns() {
        Map<String, Integer> counts = new TreeMap<>();
        for (MatchResult line : SIGN_INS.matcher(metrics()).results().toList()) {
            counts.put(line.group(1), Integer.valueOf(line.group(2)));
        }
        return counts;
    }

    private String metrics() {
        return new String(get(metricsPort, METRICS, "Bearer " + TOKEN, null).getResponseBody());
    }

    private static EntityExchangeResult<byte[]> get(
            int port, String path, @Nullable String authorization, @Nullable String session) {
        return client(port).get().uri(path)
                .headers(headers -> {
                    if (authorization != null) {
                        headers.set(HttpHeaders.AUTHORIZATION, authorization);
                    }
                    if (session != null) {
                        headers.set("X-Auth-Token", session);
                    }
                })
                .exchange().returnResult(byte[].class);
    }

    /** Without a code if it is null. */
    private EntityExchangeResult<byte[]> signIn(String username, String password, @Nullable String code) {
        String codeField = code == null ? "" : ", \"code\": \"%s\"".formatted(code);
        return client(appPort).post().uri("/api/v1/session")
                .contentType(MediaType.APPLICATION_JSON)
                .body("{\"username\": \"%s\", \"password\": \"%s\"%s}".formatted(username, password, codeField))
                .exchange().returnResult(byte[].class);
    }

    private static RestTestClient client(int port) {
        return RestTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }
}
