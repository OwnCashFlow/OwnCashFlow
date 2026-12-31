package io.github.owncashflow.session;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.twofactor.RecoveryCodes;
import io.github.owncashflow.twofactor.TestCodes;
import io.github.owncashflow.twofactor.Totp;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import jakarta.servlet.ServletException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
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
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Signing in with two-factor sign-in. {@link SessionEndpointTest} is about signing in without it. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class SecondStepTest {

    private static final String SESSION = "/api/v1/session";
    private static final String TOKEN = "X-Auth-Token";
    private static final String WRONG_PASSWORD = "a-wrong-password";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private TwoFactorRepository twoFactorRepository;

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    void asksForACodeOnlyAfterTheRightPassword() throws Exception {
        TestUser user = testUsers.addMember(false);
        twoFactorRepository.start(user.id(), Totp.newSecret());
        // It isn't on before the first right code.
        signIn(user, null).andExpect(status().isOk());
        String secret = turnOn(user);

        expectWrongPassword(signIn(user, WRONG_PASSWORD, null));
        expectWrongPassword(signIn(user, WRONG_PASSWORD, TestCodes.current(secret)));
        expectRejected(signIn(user, null), "code-required");
        expectRejected(signIn(user, " "), "code-required");
        expectRejected(signIn(user, TestCodes.WRONG), "wrong-code");

        String code = TestCodes.current(secret);
        signIn(user, code).andExpect(status().isOk()).andExpect(header().exists(TOKEN));
        expectRejected(signIn(user, code), "wrong-code");
        assertEquals(List.of("SIGNED_IN", "SIGNED_IN"), recorded(user));

        testUsers.deactivate(user);
        expectWrongPassword(signIn(user, null));
    }

    @Test
    void aRecoveryCodeReplacesOneCode() throws Exception {
        TestUser user = testUsers.addMember(false);
        turnOn(user);
        List<String> codes = replaceRecoveryCodes(user);
        TestUser other = testUsers.addToHouseholdOf(user);
        turnOn(other);
        List<String> codesOfOther = replaceRecoveryCodes(other);

        expectRejected(signIn(user, codesOfOther.getFirst()), "wrong-code");
        // As people may type it.
        String typed = codes.getFirst().replace("-", " ").toUpperCase(Locale.ROOT);
        signIn(user, typed).andExpect(status().isOk()).andExpect(header().exists(TOKEN));

        expectRejected(signIn(user, codes.getFirst()), "wrong-code");
        assertEquals(9, twoFactorRepository.countRecoveryCodes(user.id()));
        assertEquals(10, twoFactorRepository.countRecoveryCodes(other.id()));
        assertEquals(List.of("SIGNED_IN_WITH_RECOVERY_CODE"), recorded(user));
    }

    @Test
    void aCodeSentTwiceAtTheSameMomentWorksOnce() throws Exception {
        TestUser user = testUsers.addMember(false);
        String secret = turnOn(user);
        String recoveryCode = replaceRecoveryCodes(user).getFirst();

        for (String code : List.of(TestCodes.current(secret), recoveryCode)) {
            Callable<Integer> signIn = () -> signIn(user, code).andReturn().getResponse().getStatus();
            List<Integer> statuses = new ArrayList<>();
            try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
                for (Future<Integer> status : executor.invokeAll(List.of(signIn, signIn))) {
                    statuses.add(status.get());
                }
            }
            statuses.sort(null);
            assertEquals(List.of(200, 401), statuses);
        }
    }

    @Test
    void tenWrongCodesBlockFurtherOnesUntilThePasswordIsReset() throws Exception {
        TestUser owner = testUsers.addOwner();
        TestUser user = testUsers.addToHouseholdOf(owner);
        String secret = turnOn(user);
        List<String> recoveryCodes = replaceRecoveryCodes(user);

        // Neither a wrong password nor a missing code counts, and a right code doesn't clear the wrong ones.
        for (int i = 0; i < 9; i++) {
            expectRejected(signIn(user, TestCodes.WRONG), "wrong-code");
        }
        expectWrongPassword(signIn(user, WRONG_PASSWORD, TestCodes.WRONG));
        expectRejected(signIn(user, null), "code-required");
        signIn(user, recoveryCodes.getFirst()).andExpect(status().isOk());
        expectRejected(signIn(user, TestCodes.WRONG), "wrong-code");

        for (String code : List.of(TestCodes.current(secret), recoveryCodes.getLast())) {
            signIn(user, code).andExpect(status().isTooManyRequests()).andExpect(header().doesNotExist(TOKEN));
        }
        // The password isn't blocked.
        expectRejected(signIn(user, null), "code-required");

        String newPassword = resetPassword(owner, user);
        expectRejected(signIn(user, newPassword, null), "code-required");
        signIn(user, newPassword, TestCodes.current(secret)).andExpect(status().isOk());
    }

    @Test
    void aProblemWithTheDatabaseDoesNotCountAsAWrongCode() throws Exception {
        TestUser user = testUsers.addMember(false);
        String secret = turnOn(user);

        jdbcClient.sql("ALTER TABLE two_factor ADD CONSTRAINT refused CHECK (user_id <> '%s') NOT VALID"
                .formatted(user.id())).update();
        try {
            for (int i = 0; i < 10; i++) {
                assertThrows(ServletException.class, () -> signIn(user, TestCodes.current(secret)));
            }
        } finally {
            jdbcClient.sql("ALTER TABLE two_factor DROP CONSTRAINT refused").update();
        }

        signIn(user, TestCodes.current(secret)).andExpect(status().isOk());
    }

    /** Returns the secret in Base32. No code is used yet, so that tests needn't wait for the next one. */
    private String turnOn(TestUser user) {
        byte[] secret = Totp.newSecret();
        twoFactorRepository.start(user.id(), secret);
        twoFactorRepository.confirm(user.id(), 0);
        return Totp.base32(secret);
    }

    private List<String> replaceRecoveryCodes(TestUser user) {
        List<String> codes = RecoveryCodes.generate();
        twoFactorRepository.replaceRecoveryCodes(user.id(), codes);
        return codes;
    }

    /** Returns the temporary password. */
    private String resetPassword(TestUser owner, TestUser member) throws Exception {
        String token = signIn(owner, null).andReturn().getResponse().getHeader(TOKEN);
        return JsonPath.read(mockMvc.perform(post(TestUsers.householdPath(mockMvc, token)
                        + "/members/" + member.id() + "/password-reset").header(TOKEN, token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.temporaryPassword");
    }

    private ResultActions signIn(TestUser user, String code) throws Exception {
        return signIn(user, TestUsers.PASSWORD, code);
    }

    /** Without a code if it is null. */
    private ResultActions signIn(TestUser user, String password, String code) throws Exception {
        String codeField = code == null ? "" : ", \"code\": \"%s\"".formatted(code);
        return mockMvc.perform(post(SESSION)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"password\": \"%s\"%s}"
                        .formatted(user.username(), password, codeField)));
    }

    /** The same answer as for an account without two-factor sign-in, and for one that doesn't exist. */
    private static void expectWrongPassword(ResultActions result) throws Exception {
        result.andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(content().json("""
                        {"title": "Unauthorized", "status": 401, "detail": "Wrong username or password."}
                        """, JsonCompareMode.STRICT));
    }

    private static void expectRejected(ResultActions result, String code) throws Exception {
        result.andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value(code));
    }

    private List<String> recorded(TestUser user) {
        return jdbcClient.sql("SELECT type FROM action WHERE actor_id = ? ORDER BY happened_at, id")
                .param(user.id()).query(String.class).list();
    }
}
