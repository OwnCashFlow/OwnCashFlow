package io.github.owncashflow.security;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

// Spring Boot turns the metrics off in tests, unlike in the app.
@SpringBootTest(properties = "management.prometheus.metrics.export.enabled=true")
@AutoConfigureMockMvc
@Import(TestUsers.class)
class EndpointAccessTest {

    /** Has no rule of its own. */
    private static final String UNKNOWN = "/unknown";

    private static final String HOUSEHOLD = "/api/v1/households/{householdId}";
    private static final String NO_SUCH_HOUSEHOLD = """
            {"title": "Not Found", "status": 404, "detail": "You have no such household."}
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @Autowired
    private TestUsers testUsers;

    @Test
    void healthIsPublicAndShowsOnlyTheStatus() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"status\":\"UP\"}", JsonCompareMode.STRICT));
    }

    @ParameterizedTest
    @ValueSource(strings = {UNKNOWN, "/actuator/env"})
    void everyOtherPathNeedsASessionAndDoesNotCreateOne(String path) throws Exception {
        mockMvc.perform(get(path))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(result -> assertNull(result.getRequest().getSession(false)));
    }

    /** They are then on the app's port. {@link MetricsTest} covers them with a token. */
    @Test
    void withoutAMetricsTokenNobodyReadsTheMetrics() throws Exception {
        mockMvc.perform(get("/actuator/prometheus").header("X-Auth-Token", tokenOf(testUsers.addOwner())))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string(""));
    }

    @Test
    void everyOtherPathNeedsAMember() throws Exception {
        getUnknownAs(testUsers.addMember(false)).andExpect(status().isNotFound());

        getUnknownAs(testUsers.add(true))
                .andExpect(status().isForbidden())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("password-change-required"));
        getUnknownAs(testUsers.add(false))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("setup-required"));
    }

    /** Asks Spring for the endpoints, so that a new one is tested too. */
    @Test
    void noEndpointOfAHouseholdAnswersMembersOfAnotherOne() throws Exception {
        String ownHousehold = TestUsers.householdPath(mockMvc, tokenOf(testUsers.addOwner()));
        List<String> strangers = List.of(tokenOf(testUsers.addOwner()), tokenOf(testUsers.addMember(false)));
        Set<String> otherEndpoints = new TreeSet<>();
        int tested = 0;

        for (RequestMappingInfo endpoint : handlerMapping.getHandlerMethods().keySet()) {
            for (String path : endpoint.getPatternValues()) {
                if (!path.startsWith(HOUSEHOLD)) {
                    otherEndpoints.add(path);
                    continue;
                }
                String rest = path.substring(HOUSEHOLD.length()).replaceAll("\\{\\w+}", UUID.randomUUID().toString());
                for (RequestMethod method : endpoint.getMethodsCondition().getMethods()) {
                    for (String token : strangers) {
                        // The same answer, so that nobody learns whether a household exists.
                        for (String household : List.of(
                                ownHousehold, "/api/v1/households/" + UUID.randomUUID(), "/api/v1/households/1")) {
                            send(method, household + rest, token)
                                    .andExpect(status().isNotFound())
                                    .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                                    .andExpect(content().json(NO_SUCH_HOUSEHOLD, JsonCompareMode.STRICT));
                        }
                        // Only because of the household: the same request to the caller's own gets another answer.
                        send(method, TestUsers.householdPath(mockMvc, token) + rest, token)
                                .andExpect(content().string(not(containsString("You have no such household."))));
                    }
                    tested++;
                }
            }
        }

        assertTrue(tested > 0);
        // An endpoint for household data must not be here.
        assertEquals(
                Set.of("/api/v1/account", "/api/v1/account/password", "/api/v1/account/two-factor",
                        "/api/v1/account/two-factor/confirmation", "/api/v1/account/two-factor/deactivation",
                        "/api/v1/account/two-factor/recovery-codes", "/api/v1/currencies", "/api/v1/households",
                        "/api/v1/session", "/api/v1/status"),
                otherEndpoints.stream().filter(path -> path.startsWith("/api/")).collect(Collectors.toSet()));
    }

    private ResultActions send(RequestMethod method, String path, String token) throws Exception {
        return mockMvc.perform(request(method.asHttpMethod(), path)
                .header("X-Auth-Token", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"));
    }

    private ResultActions getUnknownAs(TestUser user) throws Exception {
        return mockMvc.perform(get(UNKNOWN).header("X-Auth-Token", tokenOf(user)));
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader("X-Auth-Token");
    }
}
