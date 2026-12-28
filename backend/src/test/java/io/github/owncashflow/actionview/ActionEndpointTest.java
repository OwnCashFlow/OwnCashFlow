package io.github.owncashflow.actionview;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.skyscreamer.jsonassert.JSONAssert;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** RecordedActionsTest checks which requests are recorded, and EndpointAccessTest the access by other households. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class ActionEndpointTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private PlatformTransactionManager transactionManager;

    /** Two people called Alex, of a household with the base currency EUR. */
    private TestUser owner;
    private TestUser member;
    private String ownerToken;
    private String memberToken;

    @BeforeEach
    void signIn() throws Exception {
        owner = testUsers.addOwner();
        member = testUsers.addToHouseholdOf(owner);
        ownerToken = tokenOf(owner);
        memberToken = tokenOf(member);
    }

    @Test
    void keepsTheOldAndNewValuesOfAnEntryAlsoAfterItIsDeleted() throws Exception {
        UUID category = addCategory("Eating out");
        Instant start = Instant.now();
        String foreign = """
                {"type": "SPENDING", "date": "2026-12-20", "amount": "1000", "currency": "CZK", "exchangeRate": "25.30",
                 "rateDirection": "FROM_BASE", "categoryId": "%s", "memberId": "%s"}
                """.formatted(category, member.id());
        String income = """
                {"type": "INCOME", "date": "2026-12-21", "amount": "50", "currency": "EUR", "memberId": "%s",
                 "note": "Sold a bike"}
                """.formatted(owner.id());
        String id = add(memberToken, foreign);
        // The same values, written in another way.
        send(ownerToken, "PUT", "/entries/" + id, foreign.replace("1000", "1000.00").replace("25.30", "25.3"))
                .andExpect(status().isOk());
        send(ownerToken, "PUT", "/entries/" + id, income).andExpect(status().isOk());
        // The log keeps the name from the time of the action.
        jdbcClient.sql("UPDATE category SET name = 'Restaurants' WHERE id = ?").param(category).update();

        actions("").andExpect(jsonPath("$.actions[*].entry.exists", contains(true, true)));
        send(memberToken, "DELETE", "/entries/" + id, "").andExpect(status().isNoContent());

        String asSpending = """
                {"type": "SPENDING", "date": "2026-12-20", "amount": "1000.00", "currency": "CZK",
                 "exchangeRate": "25.3", "rateDirection": "FROM_BASE", "baseAmount": "39.53",
                 "category": {"id": "%s", "name": "Eating out"},
                 "member": {"userId": "%s", "displayName": "Alex"}, "note": null}
                """.formatted(category, member.id());
        String asIncome = """
                {"type": "INCOME", "date": "2026-12-21", "amount": "50.00", "currency": "EUR", "exchangeRate": "1",
                 "rateDirection": "TO_BASE", "baseAmount": "50.00", "category": null,
                 "member": {"userId": "%s", "displayName": "Alex"}, "note": "Sold a bike"}
                """.formatted(owner.id());
        String answer = actions("").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        for (int i = 0; i < 3; i++) {
            Instant happenedAt = Instant.parse(JsonPath.read(answer, "$.actions[" + i + "].happenedAt"));
            // The clocks of the app and the database may differ a little.
            assertTrue(Duration.between(start, happenedAt).abs().compareTo(Duration.ofMinutes(1)) < 0);
        }
        String withoutIdsAndTimes = JsonPath.parse(answer)
                .delete("$.actions[*].id").delete("$.actions[*].happenedAt").jsonString();
        JSONAssert.assertEquals("""
                {"hasMore": false, "actions": [
                  {"type": "ENTRY_DELETED", "actor": {"userId": "%2$s", "displayName": "Alex"},
                   "entry": {"id": "%1$s", "exists": false, "old": %5$s}},
                  {"type": "ENTRY_CHANGED", "actor": {"userId": "%3$s", "displayName": "Alex"},
                   "entry": {"id": "%1$s", "exists": false, "old": %4$s, "new": %5$s}},
                  {"type": "ENTRY_ADDED", "actor": {"userId": "%2$s", "displayName": "Alex"},
                   "entry": {"id": "%1$s", "exists": false, "new": %4$s}}]}
                """.formatted(id, member.id(), owner.id(), asSpending, asIncome), withoutIdsAndTimes, true);
    }

    @Test
    void keepsWhatWasDoneToCategoriesAndMembersButNoPassword() throws Exception {
        String category = JsonPath.read(send(memberToken, "POST", "/categories", """
                {"kind": "INCOME", "name": "Hobby"}
                """).andReturn().getResponse().getContentAsString(), "$.id");
        String username = "user-" + UUID.randomUUID().toString().substring(0, 13);
        String added = send(ownerToken, "POST", "/members", """
                {"username": "%s", "displayName": "Kim"}
                """.formatted(username)).andReturn().getResponse().getContentAsString();
        String kim = JsonPath.read(added, "$.member.userId");
        // The second of each pair changes nothing.
        for (String change : List.of("{\"name\": \"Hobbies\", \"archived\": true}", "{\"archived\": true}",
                "{\"archived\": false}", "{\"name\": \"Hobbies\", \"archived\": false}")) {
            send(memberToken, "PATCH", "/categories/" + category, change).andExpect(status().isOk());
        }
        for (boolean active : List.of(false, false, true, true)) {
            send(ownerToken, "PATCH", "/members/" + kim, "{\"active\": %s}".formatted(active))
                    .andExpect(status().isOk());
        }
        String reset = send(ownerToken, "POST", "/members/" + kim + "/password-reset", "")
                .andReturn().getResponse().getContentAsString();
        // The log keeps the names from the time of the action.
        jdbcClient.sql("UPDATE category SET name = 'Sport' WHERE id = ?").param(UUID.fromString(category)).update();
        jdbcClient.sql("UPDATE app_user SET display_name = 'Robin' WHERE id = ?")
                .param(UUID.fromString(kim)).update();

        String answer = actions("").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String withoutIdsTimesAndActors = JsonPath.parse(answer).delete("$.actions[*].id")
                .delete("$.actions[*].happenedAt").delete("$.actions[*].actor").jsonString();
        JSONAssert.assertEquals("""
                {"hasMore": false, "actions": [
                  {"type": "MEMBER_PASSWORD_RESET", "member": {"new": %1$s}},
                  {"type": "MEMBER_REACTIVATED", "member": {"new": %1$s}},
                  {"type": "MEMBER_DEACTIVATED", "member": {"new": %1$s}},
                  {"type": "CATEGORY_RESTORED", "category": {"new": {"kind": "INCOME", "name": "Hobbies"}}},
                  {"type": "CATEGORY_ARCHIVED", "category": {"new": {"kind": "INCOME", "name": "Hobbies"}}},
                  {"type": "CATEGORY_RENAMED", "category": {"old": {"kind": "INCOME", "name": "Hobby"},
                                                            "new": {"kind": "INCOME", "name": "Hobbies"}}},
                  {"type": "MEMBER_ADDED", "member": {"new": %1$s}},
                  {"type": "CATEGORY_ADDED", "category": {"new": {"kind": "INCOME", "name": "Hobby"}}}]}
                """.formatted("{\"username\": \"%s\", \"displayName\": \"Kim\"}".formatted(username)),
                withoutIdsTimesAndActors, true);

        String hash = jdbcClient.sql("SELECT password_hash FROM app_user WHERE id = ?")
                .param(UUID.fromString(kim)).query(String.class).single();
        for (String secret : List.<String>of(JsonPath.read(added, "$.temporaryPassword"),
                JsonPath.read(reset, "$.temporaryPassword"), hash)) {
            assertEquals(0, jdbcClient.sql("SELECT count(*) FROM action a WHERE strpos(a::text, ?) > 0")
                    .param(secret).query(Long.class).single());
        }
    }

    @Test
    void theLogStartsWithTheHouseholdBeingSetUp() throws Exception {
        ownerToken = tokenOf(testUsers.add(false));
        mockMvc.perform(request(HttpMethod.POST, "/api/v1/households")
                .header("X-Auth-Token", ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name": "Our home", "baseCurrency": "CHF", "ownerDisplayName": "Sam", "language": "en"}
                        """)).andExpect(status().isCreated());

        // The first categories are not listed.
        actions("").andExpect(jsonPath("$.actions", hasSize(1)))
                .andExpect(jsonPath("$.actions[0].type").value("HOUSEHOLD_SET_UP"))
                .andExpect(jsonPath("$.actions[0].actor.displayName").value("Sam"))
                .andExpect(jsonPath("$.actions[0].household.new.name").value("Our home"))
                .andExpect(jsonPath("$.actions[0].household.new.baseCurrency").value("CHF"));
    }

    @Test
    void aChangeThatWaitedForAnotherOneHasTheValuesOfThatOneAsOldValues() throws Exception {
        UUID before = addCategory("Groceries");
        UUID meanwhile = addCategory("Pets");
        String entry = """
                {"type": "SPENDING", "date": "2026-12-20", "amount": "%s", "currency": "EUR", "categoryId": "%s",
                 "memberId": "%s"}
                """;
        String id = add(memberToken, entry.formatted("1", before, member.id()));

        afterWaiting(() -> jdbcClient.sql("""
                                UPDATE entry SET amount = 2, base_amount = 2, category_id = ?, member_id = ?
                                WHERE id = ?
                                """)
                        .params(meanwhile, owner.id(), UUID.fromString(id)).update(),
                () -> send(memberToken, "PUT", "/entries/" + id, entry.formatted("3", before, member.id())));
        actions("?limit=1")
                .andExpect(jsonPath("$.actions[0].entry.old.amount").value("2.00"))
                .andExpect(jsonPath("$.actions[0].entry.old.category.name").value("Pets"))
                .andExpect(jsonPath("$.actions[0].entry.old.member.userId").value(owner.id().toString()))
                .andExpect(jsonPath("$.actions[0].entry.new.amount").value("3.00"));
    }

    @Test
    void whatSomeoneElseHasJustDoneToACategoryOrMemberIsNotRecordedAgain() throws Exception {
        UUID category = addCategory("Groceries");
        afterWaiting(() -> jdbcClient.sql("UPDATE category SET name = 'Food', archived = TRUE WHERE id = ?")
                        .param(category).update(),
                () -> send(ownerToken, "PATCH", "/categories/" + category,
                        "{\"name\": \"Market\", \"archived\": true}"));
        afterWaiting(() -> testUsers.deactivate(member),
                () -> send(ownerToken, "PATCH", "/members/" + member.id(), "{\"active\": false}"));

        actions("").andExpect(jsonPath("$.actions[*].type", contains("CATEGORY_RENAMED")))
                .andExpect(jsonPath("$.actions[0].category.old.name").value("Food"));
    }

    @Test
    void givesTheNewestUpToTheLimit() throws Exception {
        for (int amount = 1; amount <= 3; amount++) {
            add(memberToken, """
                    {"type": "SPENDING", "date": "2026-12-20", "amount": "%d", "currency": "EUR", "memberId": "%s",
                     "note": "Market"}
                    """.formatted(amount, member.id()));
        }

        actions("?limit=2")
                .andExpect(jsonPath("$.hasMore").value(true))
                .andExpect(jsonPath("$.actions[*].entry.new.amount", contains("3.00", "2.00")));
        actions("?limit=3")
                .andExpect(jsonPath("$.hasMore").value(false))
                .andExpect(jsonPath("$.actions", hasSize(3)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-1", "100001", "many"})
    void refusesInvalidLimits(String limit) throws Exception {
        actions("?limit=" + limit)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void onlyTheOwnerReadsTheLogAndOnlyThatOfTheOwnHousehold() throws Exception {
        add(memberToken, """
                {"type": "SPENDING", "date": "2026-12-20", "amount": "5", "currency": "EUR", "memberId": "%s",
                 "note": "Market"}
                """.formatted(member.id()));

        send(memberToken, "GET", "/actions", "")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("not-allowed"));
        String otherToken = tokenOf(testUsers.addOwner());
        send(otherToken, "GET", "/actions", "")
                .andExpect(status().isOk())
                .andExpect(content().json("{\"hasMore\": false, \"actions\": []}", JsonCompareMode.STRICT));
        mockMvc.perform(request(HttpMethod.GET, TestUsers.householdPath(mockMvc, ownerToken) + "/actions")
                        .header("X-Auth-Token", otherToken))
                .andExpect(status().isNotFound());
    }

    /** Sends the request while the change is not committed yet, so that it has to wait. It must succeed afterwards. */
    private void afterWaiting(Runnable change, Callable<ResultActions> request) throws Exception {
        CompletableFuture<ResultActions> waiting = new TransactionTemplate(transactionManager).execute(transaction -> {
            change.run();
            CompletableFuture<ResultActions> sent = CompletableFuture.supplyAsync(() -> {
                try {
                    return request.call();
                } catch (Exception exception) {
                    throw new IllegalStateException(exception);
                }
            });
            waitUntilAQueryWaitsForALock();
            assertFalse(sent.isDone());
            return sent;
        });
        waiting.get(10, TimeUnit.SECONDS).andExpect(status().isOk());
    }

    private void waitUntilAQueryWaitsForALock() {
        Instant deadline = Instant.now().plusSeconds(10);
        while (jdbcClient.sql("SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'")
                .query(Long.class).single() == 0) {
            assertTrue(Instant.now().isBefore(deadline), "The change did not wait for the other one.");
            try {
                Thread.sleep(20);
            } catch (InterruptedException exception) {
                throw new IllegalStateException(exception);
            }
        }
    }

    private ResultActions actions(String query) throws Exception {
        return send(ownerToken, "GET", "/actions" + query, "");
    }

    /** Returns the ID of the entry. */
    private String add(String token, String entry) throws Exception {
        String added = send(token, "POST", "/entries", entry)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(added, "$.id");
    }

    private UUID addCategory(String name) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, kind, name)
                        SELECT household_id, 'SPENDING', ? FROM household_member WHERE user_id = ?
                        RETURNING id
                        """)
                .params(name, owner.id()).query(UUID.class).single();
    }

    private ResultActions send(String token, String method, String path, String body) throws Exception {
        return mockMvc.perform(request(HttpMethod.valueOf(method), TestUsers.householdPath(mockMvc, token) + path)
                .header("X-Auth-Token", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(request(HttpMethod.POST, "/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader("X-Auth-Token");
    }
}
