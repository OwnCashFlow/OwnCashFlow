package io.github.owncashflow.actionview;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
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
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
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
    private UserSessions userSessions;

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
        // Leaves the log empty, without the two sign-ins.
        jdbcClient.sql("DELETE FROM action WHERE actor_id IN (?, ?)").params(owner.id(), member.id()).update();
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

        expectNotInTheLog(JsonPath.read(added, "$.temporaryPassword"), JsonPath.read(reset, "$.temporaryPassword"),
                passwordHash(UUID.fromString(kim)));
    }

    @Test
    void keepsWhatPeopleDoToTheirAccountsAndWhenTheySignInAndOutButNoPassword() throws Exception {
        String newPassword = "another-invented-password";
        String oldHash = passwordHash(member.id());
        for (String name : List.of("Robin", " Robin ")) {
            sendOutsideHousehold(memberToken, "PATCH", "/account", "{\"displayName\": \"%s\"}".formatted(name))
                    .andExpect(status().isOk());
        }
        // None of these is recorded: a wrong password, a session ended by the new password, and an expired one.
        String endedByChange = tokenOf(member);
        String expired = tokenOf(owner);
        sendOutsideHousehold("", "POST", "/session", """
                {"username": "%s", "password": "a-wrong-password"}
                """.formatted(member.username())).andExpect(status().isUnauthorized());
        String token = sendOutsideHousehold(memberToken, "PUT", "/account/password", """
                {"currentPassword": "%s", "newPassword": "%s"}
                """.formatted(TestUsers.PASSWORD, newPassword))
                .andExpect(status().isNoContent()).andReturn().getResponse().getHeader("X-Auth-Token");
        jdbcClient.sql("UPDATE spring_session SET last_access_time = 0 WHERE session_id = ?").param(expired).update();
        for (String ended : List.of(endedByChange, expired)) {
            sendOutsideHousehold(ended, "DELETE", "/session", "").andExpect(status().isUnauthorized());
        }
        sendOutsideHousehold(token, "DELETE", "/session", "").andExpect(status().isNoContent());

        String answer = actions("").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String withoutIdsAndTimes = JsonPath.parse(answer)
                .delete("$.actions[*].id").delete("$.actions[*].happenedAt").jsonString();
        JSONAssert.assertEquals("""
                {"hasMore": false, "actions": [
                  {"type": "SIGNED_OUT", "actor": %1$s},
                  {"type": "PASSWORD_CHANGED", "actor": %1$s},
                  {"type": "SIGNED_IN", "actor": {"userId": "%2$s", "displayName": "Alex"}},
                  {"type": "SIGNED_IN", "actor": %1$s},
                  {"type": "NAME_CHANGED", "actor": %1$s,
                   "member": {"old": {"username": "%3$s", "displayName": "Alex"},
                              "new": {"username": "%3$s", "displayName": "Robin"}}}]}
                """.formatted("{\"userId\": \"%s\", \"displayName\": \"Robin\"}".formatted(member.id()),
                owner.id(), member.username()), withoutIdsAndTimes, true);
        expectNotInTheLog(TestUsers.PASSWORD, newPassword, oldHash, passwordHash(member.id()));
    }

    @Test
    void aSessionEndedByADeactivationWhileSigningOutIsNoSignOut() throws Exception {
        afterWaiting(HttpStatus.NO_CONTENT, () -> {
            jdbcClient.sql("SELECT id FROM app_user WHERE id = ? FOR UPDATE").param(member.id()).query().singleRow();
            userSessions.endAll(member.id());
        }, () -> sendOutsideHousehold(memberToken, "DELETE", "/session", ""));

        actions("").andExpect(jsonPath("$.actions", hasSize(0)));
    }

    @Test
    void whatWaitedForTheHouseholdToBeSetUpIsRecorded() throws Exception {
        TestUser signingOut = testUsers.add(false);
        TestUser changingPassword = testUsers.add(false);
        String signingOutToken = tokenOf(signingOut);
        String changingPasswordToken = tokenOf(changingPassword);

        afterWaiting(HttpStatus.NO_CONTENT, () -> setUpHousehold(signingOut),
                () -> sendOutsideHousehold(signingOutToken, "DELETE", "/session", ""));
        afterWaiting(HttpStatus.NO_CONTENT, () -> setUpHousehold(changingPassword),
                () -> sendOutsideHousehold(changingPasswordToken, "PUT", "/account/password", """
                        {"currentPassword": "%s", "newPassword": "another-invented-password"}
                        """.formatted(TestUsers.PASSWORD)));

        assertEquals(List.of("SIGNED_OUT", "PASSWORD_CHANGED"),
                jdbcClient.sql("SELECT type FROM action WHERE actor_id IN (?, ?) ORDER BY happened_at")
                        .params(signingOut.id(), changingPassword.id()).query(String.class).list());
    }

    private void setUpHousehold(TestUser user) {
        jdbcClient.sql("UPDATE app_user SET display_name = 'Sam' WHERE id = ?").param(user.id()).update();
        jdbcClient.sql("""
                        WITH home AS (
                            INSERT INTO household (name, base_currency) VALUES ('Our home', 'EUR') RETURNING id
                        )
                        INSERT INTO household_member (household_id, user_id, role) SELECT id, ?, 'OWNER' FROM home
                        """).param(user.id()).update();
    }

    /** What the commands on the host do is in ResetOwnerPasswordCommandTest and scripts/smoke. */
    @Test
    void whatHappenedOnTheHostHasNoActor() throws Exception {
        jdbcClient.sql("""
                        INSERT INTO action (household_id, type, subject_id)
                        SELECT household_id, 'OWNER_PASSWORD_RESET', user_id FROM household_member WHERE user_id = ?
                        """).param(owner.id()).update();

        actions("").andExpect(jsonPath("$.actions[0].type").value("OWNER_PASSWORD_RESET"))
                .andExpect(jsonPath("$.actions[0].actor").doesNotExist());

        // As deploy/backup.sh writes it.
        jdbcClient.sql("""
                        INSERT INTO action (household_id, type, new_values)
                        SELECT household_id, 'BACKUP_RESTORED', '{"takenAt": "2026-12-28T00:14:03Z"}'
                        FROM household_member WHERE user_id = ?
                        """).param(owner.id()).update();

        actions("?limit=1").andExpect(jsonPath("$.actions[0].type").value("BACKUP_RESTORED"))
                .andExpect(jsonPath("$.actions[0].actor").doesNotExist())
                .andExpect(jsonPath("$.actions[0].backup.new.takenAt").value("2026-12-28T00:14:03Z"));
    }

    @Test
    void theLogStartsWithTheHouseholdBeingSetUp() throws Exception {
        TestUser first = testUsers.add(true);
        sendOutsideHousehold(tokenOf(first), "DELETE", "/session", "").andExpect(status().isNoContent());
        ownerToken = sendOutsideHousehold(tokenOf(first), "PUT", "/account/password", """
                {"newPassword": "another-invented-password"}
                """).andExpect(status().isNoContent()).andReturn().getResponse().getHeader("X-Auth-Token");
        sendOutsideHousehold(ownerToken, "POST", "/households", """
                {"name": "Our home", "baseCurrency": "CHF", "ownerDisplayName": "Sam", "language": "en"}
                """).andExpect(status().isCreated());

        // What came before and the first categories are not listed.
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

        afterWaiting(HttpStatus.OK, () -> jdbcClient.sql("""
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
        afterWaiting(HttpStatus.OK, () -> jdbcClient.sql("UPDATE category SET name = 'Food', archived = TRUE WHERE id = ?")
                        .param(category).update(),
                () -> send(ownerToken, "PATCH", "/categories/" + category,
                        "{\"name\": \"Market\", \"archived\": true}"));
        afterWaiting(HttpStatus.OK, () -> testUsers.deactivate(member),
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

    @Test
    void filtersByKindMemberAndDay() throws Exception {
        for (ActionType type : ActionType.values()) {
            record(type.name(), owner, "2026-12-20T12:00:00Z");
        }
        for (var expected : Map.of(
                "ENTRIES_ADDED", List.of("ENTRY_ADDED"),
                "ENTRIES_CHANGED", List.of("ENTRY_CHANGED"),
                "ENTRIES_DELETED", List.of("ENTRY_DELETED"),
                "CATEGORIES",
                List.of("CATEGORY_ADDED", "CATEGORY_RENAMED", "CATEGORY_ARCHIVED", "CATEGORY_RESTORED"),
                "HOUSEHOLD", List.of("HOUSEHOLD_SET_UP", "MEMBER_ADDED", "MEMBER_DEACTIVATED", "MEMBER_REACTIVATED",
                        "MEMBER_PASSWORD_RESET", "LOG_TURNED_ON", "LOG_TURNED_OFF", "BACKUP_RESTORED"),
                "ACCOUNTS", List.of("NAME_CHANGED", "PASSWORD_CHANGED", "OWNER_PASSWORD_RESET"),
                "SIGN_INS", List.of("SIGNED_IN", "SIGNED_OUT")).entrySet()) {
            actions("?kind=" + expected.getKey())
                    .andExpect(jsonPath("$.actions[*].type", containsInAnyOrder(expected.getValue().toArray())));
        }

        record("SIGNED_IN", member, "2026-12-21T12:00:00Z");
        record("PASSWORD_CHANGED", member, "2026-12-22T12:00:00Z");
        record("SIGNED_OUT", member, "2026-12-23T12:00:00Z");
        String byMember = "?memberId=" + member.id();
        actions(byMember).andExpect(
                jsonPath("$.actions[*].type", contains("SIGNED_OUT", "PASSWORD_CHANGED", "SIGNED_IN")));
        actions(byMember + "&memberId=" + owner.id()).andExpect(
                jsonPath("$.actions", hasSize(ActionType.values().length + 3)));
        actions(byMember + "&kind=SIGN_INS&kind=ENTRIES_ADDED&from=2026-12-22&to=2026-12-23&timeZone=UTC&limit=1")
                .andExpect(jsonPath("$.hasMore").value(false))
                .andExpect(jsonPath("$.actions[*].type", contains("SIGNED_OUT")));
    }

    /** In Kyiv, the clocks went forward on 29 March 2026, so that day had only 23 hours. */
    @Test
    void daysStartAndEndInTheTimeZoneOfTheRequest() throws Exception {
        List<String> times = List.of("2026-03-28T21:59:59.999999Z", "2026-03-28T22:00:00Z",
                "2026-03-29T03:59:59.999999Z", "2026-03-29T04:00:00Z", "2026-03-29T20:59:59.999999Z",
                "2026-03-29T21:00:00Z", "2026-03-30T03:59:59.999999Z", "2026-03-30T04:00:00Z");
        for (String time : times) {
            record("SIGNED_IN", member, time);
        }

        expectTimes("?from=2026-03-29&to=2026-03-29&timeZone=Europe/Kyiv", times.subList(1, 5));
        expectTimes("?from=2026-03-29&to=2026-03-29&timeZone=America/New_York", times.subList(3, 7));
        expectTimes("?from=2026-03-29&timeZone=Europe/Kyiv", times.subList(1, 8));
        expectTimes("?to=2026-03-29&timeZone=America/New_York", times.subList(0, 7));
    }

    private void expectTimes(String query, List<String> expected) throws Exception {
        actions(query).andExpect(jsonPath("$.actions[*].happenedAt", contains(expected.reversed().toArray())));
    }

    @Test
    void theIdOfAMemberOfAnotherHouseholdFindsNothing() throws Exception {
        TestUser otherOwner = testUsers.addOwner();
        record("SIGNED_IN", otherOwner, "2026-12-20T12:00:00Z");

        actions("?memberId=" + otherOwner.id())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actions", hasSize(0)));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "limit=0", "limit=-1", "limit=100001", "limit=many",
            "kind=", "kind=ENTRIES", "memberId=", "memberId=1",
            "from=2026-12-20", "to=2026-12-20", "from=2026-12-20&timeZone=", "from=2026-12-20&timeZone=Nowhere/Else",
            "timeZone=Nowhere/Else", "from=2026-02-30&timeZone=UTC", "from=1999-12-31&timeZone=UTC",
            "to=2100-01-01&timeZone=UTC", "from=2026-12-21&to=2026-12-20&timeZone=UTC"})
    void refusesInvalidParameters(String query) throws Exception {
        actions("?" + query)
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
        TestUser otherOwner = testUsers.addOwner();
        String otherToken = tokenOf(otherOwner);
        send(otherToken, "GET", "/actions", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actions[*].type", contains("SIGNED_IN")))
                .andExpect(jsonPath("$.actions[0].actor.userId").value(otherOwner.id().toString()));
        mockMvc.perform(request(HttpMethod.GET, TestUsers.householdPath(mockMvc, ownerToken) + "/actions")
                        .header("X-Auth-Token", otherToken))
                .andExpect(status().isNotFound());
    }

    /** Sends the request while the change is not committed yet, so that it has to wait, and checks its status. */
    private void afterWaiting(HttpStatus expected, Runnable change, Callable<ResultActions> request) throws Exception {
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
        waiting.get(10, TimeUnit.SECONDS).andExpect(status().is(expected.value()));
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

    /** Without values, which the filters don't look at. */
    private void record(String type, TestUser actor, String happenedAt) {
        jdbcClient.sql("""
                        INSERT INTO action (household_id, actor_id, type, happened_at)
                        SELECT household_id, user_id, ?, ?::timestamptz FROM household_member WHERE user_id = ?
                        """).params(type, happenedAt, actor.id()).update();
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

    private String passwordHash(UUID userId) {
        return jdbcClient.sql("SELECT password_hash FROM app_user WHERE id = ?")
                .param(userId).query(String.class).single();
    }

    /** Searches the actions of all households. */
    private void expectNotInTheLog(String... secrets) {
        for (String secret : secrets) {
            assertEquals(0, jdbcClient.sql("SELECT count(*) FROM action a WHERE strpos(a::text, ?) > 0")
                    .param(secret).query(Long.class).single());
        }
    }

    private ResultActions send(String token, String method, String path, String body) throws Exception {
        return perform(token, method, TestUsers.householdPath(mockMvc, token) + path, body);
    }

    private ResultActions sendOutsideHousehold(String token, String method, String path, String body)
            throws Exception {
        return perform(token, method, "/api/v1" + path, body);
    }

    private ResultActions perform(String token, String method, String path, String body) throws Exception {
        return mockMvc.perform(request(HttpMethod.valueOf(method), path)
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
