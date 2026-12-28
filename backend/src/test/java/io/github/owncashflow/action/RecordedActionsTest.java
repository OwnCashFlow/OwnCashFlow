package io.github.owncashflow.action;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class RecordedActionsTest {

    private static final String HOUSEHOLD = "/api/v1/households/{householdId}";

    /** Endpoints that change something, but don't record it before #199 and #200. */
    private static final Set<String> NOT_RECORDED_YET = Set.of(
            // #199
            "POST /api/v1/households",
            "POST " + HOUSEHOLD + "/categories",
            "PATCH " + HOUSEHOLD + "/categories/{id}",
            "POST " + HOUSEHOLD + "/members",
            "PATCH " + HOUSEHOLD + "/members/{userId}",
            "POST " + HOUSEHOLD + "/members/{userId}/password-reset",
            // #200
            "PATCH /api/v1/account",
            "PUT /api/v1/account/password",
            "POST /api/v1/session",
            "DELETE /api/v1/session");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private ActionLogService actionLogService;

    private final Set<String> tested = new TreeSet<>();
    private TestUser member;
    private String token;
    private String household;

    /** Asks Spring for the endpoints, so that a new one fails here until someone decides what it records. */
    @Test
    void everyEndpointThatChangesSomethingRecordsExactlyItsAction() throws Exception {
        member = testUsers.addMember(false);
        token = mockMvc.perform(request(HttpMethod.POST, "/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(member.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader("X-Auth-Token");
        household = TestUsers.householdPath(mockMvc, token);
        String entry = """
                {"type": "SPENDING", "date": "2026-12-20", "amount": "%s", "currency": "EUR", "memberId": "%s",
                 "note": "Market"}
                """;

        String added = expect(ActionType.ENTRY_ADDED, "POST", "/entries", "", entry.formatted("5", member.id()));
        String id = JsonPath.read(added, "$.id");
        expect(ActionType.ENTRY_CHANGED, "PUT", "/entries/{id}", id, entry.formatted("6", member.id()));
        expect(ActionType.ENTRY_DELETED, "DELETE", "/entries/{id}", id, "");

        Set<String> known = new TreeSet<>(NOT_RECORDED_YET);
        known.addAll(tested);
        assertEquals(known, changingEndpoints());
    }

    @Test
    void refusesToRecordOutsideATransaction() {
        assertThrows(IllegalTransactionStateException.class, () -> actionLogService.record(
                UUID.randomUUID(), UUID.randomUUID(), ActionType.ENTRY_ADDED, UUID.randomUUID(), null, null));
    }

    /** Sends a request that is refused, which must record nothing, and then the given one. Returns its answer. */
    private String expect(ActionType type, String method, String path, String id, String body) throws Exception {
        tested.add(method + " " + HOUSEHOLD + path);
        List<String> expected = new ArrayList<>(recorded());

        String refusedId = method.equals("DELETE") ? UUID.randomUUID().toString() : id;
        send(method, path.replace("{id}", refusedId), "{}").andExpect(status().is4xxClientError());
        assertEquals(expected, recorded());

        String answer = send(method, path.replace("{id}", id), body)
                .andExpect(status().is2xxSuccessful())
                .andReturn().getResponse().getContentAsString();
        expected.add(type.name());
        assertEquals(expected, recorded());
        return answer;
    }

    private ResultActions send(String method, String path, String body) throws Exception {
        return mockMvc.perform(request(HttpMethod.valueOf(method), household + path)
                .header("X-Auth-Token", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    /** The actions of the member, oldest first. */
    private List<String> recorded() {
        return jdbcClient.sql("SELECT type FROM action WHERE actor_id = ? ORDER BY happened_at, id")
                .param(member.id()).query(String.class).list();
    }

    private Set<String> changingEndpoints() {
        Set<String> endpoints = new TreeSet<>();
        for (RequestMappingInfo endpoint : handlerMapping.getHandlerMethods().keySet()) {
            for (String path : endpoint.getPatternValues()) {
                for (RequestMethod method : endpoint.getMethodsCondition().getMethods()) {
                    if (path.startsWith("/api/") && method != RequestMethod.GET) {
                        endpoints.add(method + " " + path);
                    }
                }
            }
        }
        return endpoints;
    }
}
