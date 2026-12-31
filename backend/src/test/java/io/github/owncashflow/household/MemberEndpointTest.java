package io.github.owncashflow.household;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.twofactor.TestCodes;
import io.github.owncashflow.twofactor.Totp;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class MemberEndpointTest {

    private static final String SESSION = "/api/v1/session";
    private static final String TOKEN = "X-Auth-Token";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private TwoFactorRepository twoFactorRepository;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Test
    void aNewMemberReplacesTheTemporaryPasswordAndNeedsNoSetup() throws Exception {
        String username = uniqueUsername();
        String added = add(tokenOf(testUsers.addOwner()), " " + username.toUpperCase() + " ", " Kim ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.member.userId").isNotEmpty())
                .andExpect(content().json("""
                        {"member": {"username": "%s", "displayName": "Kim", "role": "MEMBER", "active": true}}
                        """.formatted(username)))
                .andReturn().getResponse().getContentAsString();
        String token = signIn(username, JsonPath.read(added, "$.temporaryPassword"));

        expectForbidden(list(token), "password-change-required");
        String newToken = mockMvc.perform(put("/api/v1/account/password")
                        .header(TOKEN, token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\": \"%s\"}".formatted(TestUsers.PASSWORD)))
                .andExpect(status().isNoContent())
                .andReturn().getResponse().getHeader(TOKEN);

        mockMvc.perform(get(SESSION).header(TOKEN, newToken))
                .andExpect(content().json("""
                        {"passwordChangeRequired": false, "household": {"name": "Our home", "role": "MEMBER"}}
                        """));
    }

    @Test
    void eachHouseholdSeesAndAddsOnlyItsOwnMembers() throws Exception {
        TestUser owner = testUsers.addOwner();
        TestUser otherOwner = testUsers.addOwner();
        String token = tokenOf(owner);
        String otherToken = tokenOf(otherOwner);
        String zoe = uniqueUsername();
        String kim = uniqueUsername();
        String other = uniqueUsername();

        String zoeId = idOf(add(token, zoe, "Zoe"));
        String kimId = idOf(add(token, kim, "kim"));
        String otherId = idOf(add(otherToken, other, "Other"));
        testUsers.deactivate(new TestUser(UUID.fromString(kimId), kim));

        // The owner first, then by name in any letter case.
        list(token).andExpect(status().isOk()).andExpect(content().json("""
                [
                  {"userId": "%s", "username": "%s", "displayName": "Alex", "role": "OWNER", "active": true,
                   "twoFactorEnabled": false},
                  {"userId": "%s", "username": "%s", "displayName": "kim", "role": "MEMBER", "active": false,
                   "twoFactorEnabled": false},
                  {"userId": "%s", "username": "%s", "displayName": "Zoe", "role": "MEMBER", "active": true,
                   "twoFactorEnabled": false}
                ]
                """.formatted(owner.id(), owner.username(), kimId, kim, zoeId, zoe), JsonCompareMode.STRICT));
        list(otherToken)
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].userId").value(otherOwner.id().toString()))
                .andExpect(jsonPath("$[1].userId").value(otherId));
    }

    @Test
    void onlyTheOwnerManagesMembers() throws Exception {
        TestUser member = testUsers.addMember(false);
        String token = tokenOf(member);

        expectForbidden(add(token, uniqueUsername(), "Kim"), "not-allowed");
        expectForbidden(resetPassword(token, member.id()), "not-allowed");
        expectForbidden(setActive(token, member.id(), false), "not-allowed");
        expectForbidden(turnOffTwoFactor(token, member.id()), "not-allowed");

        list(token).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void theNoticeAboutTheLogIsConfirmedOnlyForTheCaller() throws Exception {
        TestUser owner = testUsers.addOwner();
        String ownerToken = tokenOf(owner);
        String memberToken = tokenOf(testUsers.addToHouseholdOf(owner));

        for (int i = 0; i < 2; i++) {
            mockMvc.perform(put(TestUsers.householdPath(mockMvc, memberToken) + "/log-notice")
                            .header(TOKEN, memberToken))
                    .andExpect(status().isNoContent());
            expectLogNoticeRequired(memberToken, false);
            expectLogNoticeRequired(ownerToken, true);
        }
    }

    private void expectLogNoticeRequired(String token, boolean required) throws Exception {
        mockMvc.perform(get(SESSION).header(TOKEN, token))
                .andExpect(jsonPath("$.household.logNoticeRequired").value(required));
    }

    @Test
    void aResetEndsAllSessionsAndReplacesThePassword() throws Exception {
        String ownerToken = tokenOf(testUsers.addOwner());
        AddedMember kim = addMember(ownerToken);
        String phone = signIn(kim.username(), kim.password());
        String laptop = signIn(kim.username(), kim.password());

        String reset = resetPassword(ownerToken, kim.id())
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"member": {"userId": "%s", "username": "%s", "displayName": "Kim", "role": "MEMBER",
                                    "active": true}}
                        """.formatted(kim.id(), kim.username())))
                .andReturn().getResponse().getContentAsString();

        expectSignedOut(phone);
        expectSignedOut(laptop);
        list(ownerToken).andExpect(status().isOk());
        assertNull(signIn(kim.username(), kim.password()));
        String newToken = signIn(kim.username(), JsonPath.read(reset, "$.temporaryPassword"));
        expectForbidden(list(newToken), "password-change-required");
    }

    @Test
    void aResetLiftsTheBlockAfterTooManyFailedAttempts() throws Exception {
        String ownerToken = tokenOf(testUsers.addOwner());
        AddedMember kim = addMember(ownerToken);
        for (int i = 0; i < 10; i++) {
            assertNull(signIn(kim.username(), "a-wrong-password"));
        }
        assertNull(signIn(kim.username(), kim.password()));

        String reset = resetPassword(ownerToken, kim.id()).andReturn().getResponse().getContentAsString();

        assertNotNull(signIn(kim.username(), JsonPath.read(reset, "$.temporaryPassword")));
    }

    @Test
    void theOwnerTurnsOffTwoFactorSignInForAMember() throws Exception {
        TestUser owner = testUsers.addOwner();
        TestUser member = testUsers.addToHouseholdOf(owner);
        TestUser waiting = testUsers.addToHouseholdOf(owner);
        String ownerToken = tokenOf(owner);
        String phone = tokenOf(member);
        turnOnTwoFactor(member);
        // Doesn't count as on before the first right code.
        twoFactorRepository.start(waiting.id(), Totp.newSecret());
        for (int i = 0; i < 10; i++) {
            signInWithCode(member, TestCodes.WRONG).andExpect(status().isUnauthorized());
        }
        signInWithCode(member, TestCodes.WRONG).andExpect(status().isTooManyRequests());

        assertEquals(List.of(true), twoFactorOf(member, list(ownerToken)));
        assertEquals(List.of(false), twoFactorOf(waiting, list(ownerToken)));
        // Other members don't even get the field.
        assertEquals(List.of(), twoFactorOf(member, list(phone)));

        // Also a second time, for example after a lost answer.
        for (int i = 0; i < 2; i++) {
            turnOffTwoFactor(ownerToken, member.id()).andExpect(status().isNoContent());
            expectSignedOut(phone);
            phone = tokenOf(member);
            assertNotNull(phone);
        }

        assertEquals(List.of(false), twoFactorOf(member, list(ownerToken)));
        assertEquals(1, jdbcClient.sql("""
                        SELECT count(*) FROM action
                        WHERE type = 'MEMBER_TWO_FACTOR_TURNED_OFF' AND actor_id = ? AND subject_id = ?
                            AND new_values ->> 'username' = ?
                        """)
                .params(owner.id(), member.id(), member.username()).query(Integer.class).single());

        // The wrong codes from before no longer count.
        turnOnTwoFactor(member);
        signInWithCode(member, TestCodes.WRONG).andExpect(status().isUnauthorized());
    }

    private void turnOnTwoFactor(TestUser user) {
        twoFactorRepository.start(user.id(), Totp.newSecret());
        twoFactorRepository.confirm(user.id(), 0);
    }

    private ResultActions signInWithCode(TestUser user, String code) throws Exception {
        return mockMvc.perform(post(SESSION)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"password\": \"%s\", \"code\": \"%s\"}"
                        .formatted(user.username(), TestUsers.PASSWORD, code)));
    }

    /** Empty if the answer doesn't have the field. */
    private static List<Boolean> twoFactorOf(TestUser user, ResultActions members) throws Exception {
        return JsonPath.read(members.andReturn().getResponse().getContentAsString(),
                "$[?(@.userId == '%s')].twoFactorEnabled".formatted(user.id()));
    }

    @Test
    void aSignInDuringAResetStartsNoSession() throws Exception {
        String ownerToken = tokenOf(testUsers.addOwner());
        AddedMember kim = addMember(ownerToken);

        assertEquals(401, statusDuringReset(ownerToken, kim, () -> mockMvc.perform(post(SESSION)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                        .formatted(kim.username(), kim.password())))));
    }

    @Test
    void aPasswordChangeDuringAResetDoesNotReplaceTheNewPassword() throws Exception {
        String ownerToken = tokenOf(testUsers.addOwner());
        AddedMember kim = addMember(ownerToken);
        String token = signIn(kim.username(), kim.password());

        // Kim still has the first temporary password, so the current one may be missing.
        assertEquals(401, statusDuringReset(ownerToken, kim, () -> mockMvc.perform(put("/api/v1/account/password")
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"newPassword\": \"%s\"}".formatted(TestUsers.PASSWORD)))));
        assertNull(signIn(kim.username(), TestUsers.PASSWORD));
    }

    /** Sends the request while a reset is not committed yet, and commits once the request waits for it. */
    private int statusDuringReset(String ownerToken, AddedMember member, Callable<ResultActions> request)
            throws Exception {
        try (ExecutorService executor = Executors.newSingleThreadExecutor()) {
            Future<ResultActions> result = new TransactionTemplate(transactionManager).execute(transaction -> {
                try {
                    resetPassword(ownerToken, member.id()).andExpect(status().isOk());
                    Future<ResultActions> running = executor.submit(request);
                    awaitWaitingQuery();
                    return running;
                } catch (Exception exception) {
                    return CompletableFuture.failedFuture(exception);
                }
            });
            return result.get(10, TimeUnit.SECONDS).andReturn().getResponse().getStatus();
        }
    }

    private void awaitWaitingQuery() throws InterruptedException {
        for (int attempt = 0; attempt < 200; attempt++) {
            if (jdbcClient.sql("SELECT EXISTS (SELECT 1 FROM pg_locks WHERE NOT granted)")
                    .query(Boolean.class).single()) {
                return;
            }
            Thread.sleep(25);
        }
        throw new AssertionError("The request did not wait for the reset.");
    }

    @Test
    void anInactiveMemberCanNotSignInUntilReactivated() throws Exception {
        String ownerToken = tokenOf(testUsers.addOwner());
        AddedMember kim = addMember(ownerToken);
        String token = signIn(kim.username(), kim.password());

        setActive(ownerToken, kim.id(), false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(kim.id().toString()))
                .andExpect(jsonPath("$.active").value(false));
        expectSignedOut(token);
        assertNull(signIn(kim.username(), kim.password()));

        setActive(ownerToken, kim.id(), true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
        // Deactivation has deleted the session, not just blocked it.
        expectSignedOut(token);
        assertNotNull(signIn(kim.username(), kim.password()));
    }

    @Test
    void theOwnerCanNotBeResetOrDeactivated() throws Exception {
        TestUser owner = testUsers.addOwner();
        String token = tokenOf(owner);
        turnOnTwoFactor(owner);

        for (ResultActions result : List.of(
                resetPassword(token, owner.id()), setActive(token, owner.id(), false),
                turnOffTwoFactor(token, owner.id()))) {
            result.andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("is-owner"));
        }

        list(token).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].active").value(true))
                .andExpect(jsonPath("$[0].twoFactorEnabled").value(true));
        // Only the code is wrong, so the password still works.
        signInWithCode(owner, TestCodes.WRONG).andExpect(jsonPath("$.code").value("wrong-code"));
    }

    @Test
    void membersOfAnotherHouseholdAreNotFoundAndStayUnchanged() throws Exception {
        String token = tokenOf(testUsers.addOwner());
        TestUser otherOwner = testUsers.addOwner();
        AddedMember otherMember = addMember(tokenOf(otherOwner));
        String otherOwnerToken = tokenOf(otherOwner);
        String otherMemberToken = signIn(otherMember.username(), otherMember.password());
        TestUser protectedMember = testUsers.addToHouseholdOf(otherOwner);
        turnOnTwoFactor(protectedMember);

        for (UUID id : List.of(otherMember.id(), otherOwner.id())) {
            resetPassword(token, id).andExpect(status().isNotFound());
            setActive(token, id, false).andExpect(status().isNotFound());
        }
        turnOffTwoFactor(token, protectedMember.id()).andExpect(status().isNotFound());
        assertEquals(List.of(true), twoFactorOf(protectedMember, list(otherOwnerToken)));

        // Both are still active and signed in, and their passwords still work.
        for (String unaffected : List.of(otherOwnerToken, otherMemberToken)) {
            mockMvc.perform(get(SESSION).header(TOKEN, unaffected)).andExpect(status().isOk());
        }
        assertNotNull(tokenOf(otherOwner));
        assertNotNull(signIn(otherMember.username(), otherMember.password()));
    }

    @Test
    void refusesUsernamesThatAreTakenInAnyHousehold() throws Exception {
        TestUser owner = testUsers.addOwner();
        String token = tokenOf(owner);

        for (String taken : new String[] {owner.username().toUpperCase(), testUsers.addOwner().username()}) {
            add(token, taken, "Kim")
                    .andExpect(status().isConflict())
                    .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value("username-taken"));
        }
        list(token).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void refusesInvalidNames() throws Exception {
        String token = tokenOf(testUsers.addOwner());

        expectInvalid(add(token, " ", "Kim"), "username");
        expectInvalid(add(token, "-kim", "Kim"), "username");
        expectInvalid(add(token, "a".repeat(33), "Kim"), "username");
        expectInvalid(add(token, uniqueUsername(), " "), "The name");
        expectInvalid(add(token, uniqueUsername(), "a".repeat(51)), "The name");
    }

    private static String uniqueUsername() {
        return "m-" + UUID.randomUUID().toString().substring(0, 13);
    }

    private static String idOf(ResultActions added) throws Exception {
        return JsonPath.read(added.andReturn().getResponse().getContentAsString(), "$.member.userId");
    }

    private static void expectForbidden(ResultActions result, String code) throws Exception {
        result.andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value(code));
    }

    private static void expectInvalid(ResultActions result, String reason) throws Exception {
        result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString(reason)));
    }

    private void expectSignedOut(String token) throws Exception {
        mockMvc.perform(get(SESSION).header(TOKEN, token)).andExpect(status().isUnauthorized());
    }

    private record AddedMember(UUID id, String username, String password) {
    }

    /** Adds Kim, who still has the temporary password. */
    private AddedMember addMember(String ownerToken) throws Exception {
        String username = uniqueUsername();
        ResultActions added = add(ownerToken, username, "Kim");
        String password = JsonPath.read(added.andReturn().getResponse().getContentAsString(), "$.temporaryPassword");
        return new AddedMember(UUID.fromString(idOf(added)), username, password);
    }

    private ResultActions resetPassword(String token, UUID userId) throws Exception {
        return mockMvc.perform(post(membersOf(token) + "/{userId}/password-reset", userId).header(TOKEN, token));
    }

    private ResultActions setActive(String token, UUID userId, boolean active) throws Exception {
        return mockMvc.perform(patch(membersOf(token) + "/{userId}", userId)
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\": %s}".formatted(active)));
    }

    private ResultActions turnOffTwoFactor(String token, UUID userId) throws Exception {
        return mockMvc.perform(delete(membersOf(token) + "/{userId}/two-factor", userId).header(TOKEN, token));
    }

    private ResultActions list(String token) throws Exception {
        return mockMvc.perform(get(membersOf(token)).header(TOKEN, token));
    }

    private ResultActions add(String token, String username, String displayName) throws Exception {
        return mockMvc.perform(post(membersOf(token))
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"displayName\": \"%s\"}".formatted(username, displayName)));
    }

    private String membersOf(String token) throws Exception {
        return TestUsers.householdPath(mockMvc, token) + "/members";
    }

    private String tokenOf(TestUser user) throws Exception {
        return signIn(user.username(), TestUsers.PASSWORD);
    }

    /** Returns null when signing in is refused. */
    private String signIn(String username, String password) throws Exception {
        return mockMvc.perform(post(SESSION)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}".formatted(username, password)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
