package io.github.owncashflow.action;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.twofactor.TestCodes;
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
import org.springframework.mock.web.MockHttpServletResponse;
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
    private TestUser owner;
    private String token;

    /** Asks Spring for the endpoints, so that a new one fails here until someone decides what it records. */
    @Test
    void everyEndpointThatChangesSomethingRecordsExactlyItsAction() throws Exception {
        owner = testUsers.add(false);
        token = mockMvc.perform(request(HttpMethod.POST, "/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(owner.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader("X-Auth-Token");

        String household = expect(List.of(ActionType.HOUSEHOLD_SET_UP), "POST", "/api/v1/households", """
                {"name": "Our home", "baseCurrency": "EUR", "ownerDisplayName": "Sam", "language": "en"}
                """);
        String householdId = JsonPath.read(household, "$.id");

        // The design leaves it out of the log: it changes nothing that the owner has to know.
        expect(List.of(), "PUT", HOUSEHOLD + "/log-notice", "", householdId);

        String entry = """
                {"type": "SPENDING", "date": "2026-12-20", "amount": "%s", "currency": "EUR", "memberId": "%s",
                 "note": "Market"}
                """;
        String addedEntry = expect(List.of(ActionType.ENTRY_ADDED), "POST", HOUSEHOLD + "/entries",
                entry.formatted("5", owner.id()), householdId);
        String entryId = JsonPath.read(addedEntry, "$.id");
        expect(List.of(ActionType.ENTRY_CHANGED), "PUT", HOUSEHOLD + "/entries/{id}",
                entry.formatted("6", owner.id()), householdId, entryId);
        expect(List.of(ActionType.ENTRY_DELETED), "DELETE", HOUSEHOLD + "/entries/{id}", "", householdId, entryId);

        String category = expect(List.of(ActionType.CATEGORY_ADDED), "POST", HOUSEHOLD + "/categories",
                "{\"kind\": \"SPENDING\", \"name\": \"Hobby\"}", householdId);
        expect(List.of(ActionType.CATEGORY_RENAMED, ActionType.CATEGORY_ARCHIVED), "PATCH",
                HOUSEHOLD + "/categories/{id}", "{\"name\": \"Hobbies\", \"archived\": true}",
                householdId, JsonPath.read(category, "$.id"));

        String member = expect(List.of(ActionType.MEMBER_ADDED), "POST", HOUSEHOLD + "/members",
                "{\"username\": \"user-%s\", \"displayName\": \"Kim\"}"
                        .formatted(UUID.randomUUID().toString().substring(0, 13)),
                householdId);
        String memberId = JsonPath.read(member, "$.member.userId");
        expect(List.of(ActionType.MEMBER_DEACTIVATED), "PATCH", HOUSEHOLD + "/members/{userId}",
                "{\"active\": false}", householdId, memberId);
        expect(List.of(ActionType.MEMBER_PASSWORD_RESET), "POST", HOUSEHOLD + "/members/{userId}/password-reset",
                "", householdId, memberId);
        jdbcClient.sql("INSERT INTO two_factor (user_id, secret, confirmed) VALUES (?, ?, TRUE)")
                .params(UUID.fromString(memberId), new byte[20]).update();
        expect(List.of(ActionType.MEMBER_TWO_FACTOR_TURNED_OFF), "DELETE",
                HOUSEHOLD + "/members/{userId}/two-factor", "", householdId, memberId);

        expect(List.of(ActionType.NAME_CHANGED), "PATCH", "/api/v1/account", "{\"displayName\": \"Robin\"}");

        String twoFactor = "/api/v1/account/two-factor";
        String password = "{\"password\": \"%s\"}".formatted(TestUsers.PASSWORD);
        // Nothing is on yet, and starting again only replaces the secret.
        String started = expect(List.of(), "POST", twoFactor, password);
        expect(List.of(ActionType.TWO_FACTOR_TURNED_ON), "POST", twoFactor + "/confirmation",
                "{\"code\": \"%s\"}".formatted(TestCodes.current(JsonPath.read(started, "$.secret"))));
        expect(List.of(ActionType.RECOVERY_CODES_REPLACED), "POST", twoFactor + "/recovery-codes", password);
        expect(List.of(ActionType.TWO_FACTOR_TURNED_OFF), "POST", twoFactor + "/deactivation", password);

        String newPassword = "another-invented-password";
        expect(List.of(ActionType.PASSWORD_CHANGED), "PUT", "/api/v1/account/password",
                "{\"currentPassword\": \"%s\", \"newPassword\": \"%s\"}".formatted(TestUsers.PASSWORD, newPassword));
        expect(List.of(ActionType.SIGNED_OUT), "DELETE", "/api/v1/session", "");
        expect(List.of(ActionType.SIGNED_IN), "POST", "/api/v1/session",
                "{\"username\": \"%s\", \"password\": \"%s\"}".formatted(owner.username(), newPassword));

        assertEquals(tested, changingEndpoints());
    }

    @Test
    void refusesToRecordOutsideATransaction() {
        assertThrows(IllegalTransactionStateException.class, () -> actionLogService.record(
                UUID.randomUUID(), UUID.randomUUID(), ActionType.ENTRY_ADDED, UUID.randomUUID(), null, null));
    }

    /**
     * Sends a request that is refused, which must record nothing, and then the given one. Returns its answer. A
     * request without a body is refused because of an unknown ID, or without one because nobody is signed in.
     */
    private String expect(List<ActionType> types, String method, String path, String body, String... ids)
            throws Exception {
        tested.add(method + " " + path);
        List<String> expected = new ArrayList<>(recorded());

        String[] refusedIds = ids.clone();
        String refusedToken = token;
        if (body.isEmpty() && ids.length > 0) {
            refusedIds[ids.length - 1] = UUID.randomUUID().toString();
        } else if (body.isEmpty()) {
            refusedToken = "";
        }
        send(refusedToken, method, path, "{}", refusedIds).andExpect(status().is4xxClientError());
        assertEquals(expected, recorded());

        MockHttpServletResponse answer = send(token, method, path, body, ids)
                .andExpect(status().is2xxSuccessful())
                .andReturn().getResponse();
        // Changing the password or turning on two-factor sign-in starts a new session.
        if (answer.getHeader("X-Auth-Token") != null) {
            token = answer.getHeader("X-Auth-Token");
        }
        types.forEach(type -> expected.add(type.name()));
        assertEquals(expected, recorded());
        return answer.getContentAsString();
    }

    private ResultActions send(
            String sessionToken, String method, String path, String body, String... ids) throws Exception {
        return mockMvc.perform(request(HttpMethod.valueOf(method), path, (Object[]) ids)
                .header("X-Auth-Token", sessionToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    /** The actions of the owner, oldest first. */
    private List<String> recorded() {
        return jdbcClient.sql("SELECT type FROM action WHERE actor_id = ? ORDER BY happened_at, id")
                .param(owner.id()).query(String.class).list();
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
