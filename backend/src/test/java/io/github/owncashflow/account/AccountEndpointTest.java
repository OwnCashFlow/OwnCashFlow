package io.github.owncashflow.account;

import static org.hamcrest.Matchers.blankOrNullString;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class AccountEndpointTest {

    private static final String SESSION = "/api/v1/session";
    private static final String TOKEN = "X-Auth-Token";
    private static final String NEW_PASSWORD = "twelve-chars";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Test
    void replacingATemporaryPasswordEndsAllOtherSessionsOfThatPerson() throws Exception {
        TestUser user = testUsers.add(true);
        String oldToken = tokenOf(user);
        String otherDevice = tokenOf(user);
        String otherPerson = tokenOf(testUsers.add(true));

        String newToken = changePassword(oldToken, "{\"newPassword\": \"%s\"}".formatted(NEW_PASSWORD))
                .andExpect(status().isNoContent())
                .andExpect(header().string(TOKEN, not(blankOrNullString())))
                .andReturn().getResponse().getHeader(TOKEN);

        mockMvc.perform(get(SESSION).header(TOKEN, newToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(user.id().toString()))
                .andExpect(jsonPath("$.passwordChangeRequired").value(false));
        mockMvc.perform(get(SESSION).header(TOKEN, oldToken)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(SESSION).header(TOKEN, otherDevice)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(SESSION).header(TOKEN, otherPerson)).andExpect(status().isOk());

        signIn(user, TestUsers.PASSWORD).andExpect(status().isUnauthorized());
        signIn(user, NEW_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void theCurrentPasswordMayBeMissingOnlyWhileAChangeIsRequired() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        expectRejected(changePassword(token, "{\"newPassword\": \"%s\"}".formatted(NEW_PASSWORD)), "wrong-password");
        expectRejected(changePassword(token, "a-wrong-password", NEW_PASSWORD), "wrong-password");
        changePassword(token, TestUsers.PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());

        String temporary = tokenOf(testUsers.add(true));
        expectRejected(changePassword(temporary, "a-wrong-password", NEW_PASSWORD), "wrong-password");
    }

    @Test
    void onlyOneOfTwoSimultaneousChangesReplacesATemporaryPassword() throws Exception {
        TestUser user = testUsers.add(true);
        String token = tokenOf(user);
        String otherDevice = tokenOf(user);

        List<Callable<Integer>> changes = List.of(
                () -> statusOfChange(token, "the-first-password"),
                () -> statusOfChange(otherDevice, "the-second-password"));
        int successes = 0;
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            for (Future<Integer> status : executor.invokeAll(changes)) {
                successes += status.get() == 204 ? 1 : 0;
            }
        }

        assertEquals(1, successes);
    }

    @Test
    void tenWrongCurrentPasswordsBlockOnlyThatSession() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);
        String otherDevice = tokenOf(user);

        // The right password in between, with a new one that isn't allowed, neither counts nor clears the failures.
        failToChangePassword(token, 9);
        expectNotAllowed(token, "short", "too short");
        failToChangePassword(token, 1);

        changePassword(token, TestUsers.PASSWORD, NEW_PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
        // Someone with a stolen phone can't keep the person from ending its session.
        signIn(user, TestUsers.PASSWORD).andExpect(status().isOk());
        changePassword(otherDevice, TestUsers.PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());
        mockMvc.perform(get(SESSION).header(TOKEN, token)).andExpect(status().isUnauthorized());
    }

    private void failToChangePassword(String token, int times) throws Exception {
        for (int i = 0; i < times; i++) {
            expectRejected(changePassword(token, "a-wrong-password", NEW_PASSWORD), "wrong-password");
        }
    }

    @Test
    void failedSignInsDoNotStopAPersonFromChangingThePassword() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);
        for (int i = 0; i < 10; i++) {
            signIn(user, "a-wrong-password").andExpect(status().isUnauthorized());
        }
        signIn(user, TestUsers.PASSWORD).andExpect(status().isTooManyRequests());

        changePassword(token, TestUsers.PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());
    }

    @Test
    void changesOnlyTheNameOfTheCaller() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);
        String otherPerson = tokenOf(testUsers.addMember(false));

        changeName(token, " Sam ")
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"id": "%s", "username": "%s", "displayName": "Sam"}
                        """.formatted(user.id(), user.username()), JsonCompareMode.STRICT));

        expectName(token, "Sam");
        expectName(otherPerson, "Alex");
    }

    @Test
    void theNameMustHave1To50Characters() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        for (String name : List.of("", " ", "a".repeat(51))) {
            changeName(token, name)
                    .andExpect(status().isBadRequest())
                    .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.detail").value("Your name must have 1 to 50 characters."));
        }

        expectName(token, "Alex");
    }

    private ResultActions changeName(String token, String name) throws Exception {
        return mockMvc.perform(patch("/api/v1/account")
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\": \"%s\"}".formatted(name)));
    }

    private void expectName(String token, String name) throws Exception {
        mockMvc.perform(get(SESSION).header(TOKEN, token)).andExpect(jsonPath("$.user.displayName").value(name));
    }

    private int statusOfChange(String token, String newPassword) throws Exception {
        return changePassword(token, "{\"newPassword\": \"%s\"}".formatted(newPassword))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void theNewPasswordHasToFollowTheRules() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        expectNotAllowed(token, "eleven-char", "too short");
        // 6 characters, but 12 in Java's own count.
        expectNotAllowed(token, "🔑".repeat(6), "too short");
        expectNotAllowed(token, "a".repeat(73), "too long");
        // 37 characters, but 74 bytes.
        expectNotAllowed(token, "é".repeat(37), "too long");
        expectNotAllowed(token, TestUsers.PASSWORD, "different from the old one");

        // The rejections above have left the password and the session as they were.
        changePassword(token, TestUsers.PASSWORD, "a".repeat(72)).andExpect(status().isNoContent());
    }

    private void expectNotAllowed(String token, String newPassword, String reason) throws Exception {
        expectRejected(changePassword(token, TestUsers.PASSWORD, newPassword), "password-not-allowed")
                .andExpect(jsonPath("$.detail").value(containsString(reason)));
    }

    private static ResultActions expectRejected(ResultActions result, String code) throws Exception {
        return result
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(jsonPath("$.code").value(code));
    }

    private ResultActions changePassword(String token, String currentPassword, String newPassword) throws Exception {
        return changePassword(token, "{\"currentPassword\": \"%s\", \"newPassword\": \"%s\"}"
                .formatted(currentPassword, newPassword));
    }

    private ResultActions changePassword(String token, String body) throws Exception {
        return mockMvc.perform(put("/api/v1/account/password")
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private String tokenOf(TestUser user) throws Exception {
        return signIn(user, TestUsers.PASSWORD).andReturn().getResponse().getHeader(TOKEN);
    }

    private ResultActions signIn(TestUser user, String password) throws Exception {
        return mockMvc.perform(post(SESSION)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"password\": \"%s\"}".formatted(user.username(), password)));
    }
}
