package io.github.owncashflow.account;

import static org.hamcrest.Matchers.matchesPattern;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.session.PasswordAttempts;
import io.github.owncashflow.twofactor.TestCodes;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.logging.LogLevel;
import org.springframework.boot.logging.LoggingSystem;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class TwoFactorEndpointTest {

    private static final String SESSION = "/api/v1/session";
    private static final String TWO_FACTOR = "/api/v1/account/two-factor";
    private static final String CONFIRMATION = TWO_FACTOR + "/confirmation";
    private static final String RECOVERY_CODES = TWO_FACTOR + "/recovery-codes";
    private static final String DEACTIVATION = TWO_FACTOR + "/deactivation";
    private static final String TOKEN = "X-Auth-Token";
    private static final String WRONG_PASSWORD = "a-wrong-password";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private PasswordAttempts codeAttempts;

    @Test
    void isOnOnlyAfterARightCode() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);
        String otherDevice = tokenOf(user);
        String otherPerson = tokenOf(testUsers.addToHouseholdOf(user));
        expectProblem(confirm(token, TestCodes.WRONG), 409, "not-started");

        String firstSecret = start(token);
        String answer = send(token, TWO_FACTOR, password(TestUsers.PASSWORD))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.secret").value(matchesPattern("[A-Z2-7]{32}")))
                .andReturn().getResponse().getContentAsString();
        String secret = JsonPath.read(answer, "$.secret");
        assertEquals("otpauth://totp/OwnCashFlow:%s?secret=%s&issuer=OwnCashFlow".formatted(user.username(), secret),
                JsonPath.read(answer, "$.uri"));
        expectProblem(confirm(token, TestCodes.WRONG), 400, "wrong-code");
        // Starting again has replaced it.
        expectProblem(confirm(token, TestCodes.current(firstSecret)), 400, "wrong-code");
        expectState(token, false, 0);

        ResultActions confirmed = confirm(token, TestCodes.current(secret)).andExpect(status().isOk());
        List<String> recoveryCodes = recoveryCodes(confirmed);
        String newToken = confirmed.andReturn().getResponse().getHeader(TOKEN);

        expectState(newToken, true, 10);
        expectStored(user, recoveryCodes);
        for (String ended : List.of(token, otherDevice)) {
            mockMvc.perform(get(SESSION).header(TOKEN, ended)).andExpect(status().isUnauthorized());
        }
        expectState(otherPerson, false, 0);
        expectProblem(send(newToken, TWO_FACTOR, password(TestUsers.PASSWORD)), 409, "already-on");
        expectProblem(confirm(newToken, TestCodes.current(secret)), 409, "not-started");
        // Sign-in needs it to refuse the same code.
        assertTrue(jdbcClient.sql("SELECT last_used_step IS NOT NULL FROM two_factor WHERE user_id = ?")
                .param(user.id()).query(Boolean.class).single());
    }

    @Test
    void aCodeSentTwiceAtTheSameMomentWorksOnce() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);
        String otherDevice = tokenOf(user);
        String code = TestCodes.current(start(token));

        List<Callable<Integer>> confirmations = List.of(
                () -> confirm(token, code).andReturn().getResponse().getStatus(),
                () -> confirm(otherDevice, code).andReturn().getResponse().getStatus());
        List<Integer> statuses = new ArrayList<>();
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            for (Future<Integer> status : executor.invokeAll(confirmations)) {
                statuses.add(status.get());
            }
        }

        // The first one has ended the session of the other.
        statuses.sort(null);
        assertEquals(List.of(200, 401), statuses);
    }

    @Test
    void replacesRecoveryCodesAndTurnsOffOnlyForTheCaller() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = turnOn(tokenOf(user));
        TestUser other = testUsers.addToHouseholdOf(user);
        String otherToken = turnOn(tokenOf(other));

        List<String> recoveryCodes = recoveryCodes(
                send(token, RECOVERY_CODES, password(TestUsers.PASSWORD)).andExpect(status().isOk()));
        // None of the old ones is left.
        expectStored(user, recoveryCodes);

        send(token, DEACTIVATION, password(TestUsers.PASSWORD))
                .andExpect(status().isNoContent())
                .andExpect(header().doesNotExist(TOKEN));
        expectState(token, false, 0);
        assertEquals(0, jdbcClient.sql("SELECT count(*) FROM two_factor WHERE user_id = ?")
                .param(user.id()).query(Integer.class).single());
        expectStored(user, List.of());
        expectState(otherToken, true, 10);

        expectProblem(send(token, RECOVERY_CODES, password(TestUsers.PASSWORD)), 409, "not-on");
        send(token, DEACTIVATION, password(TestUsers.PASSWORD)).andExpect(status().isNoContent());
        assertEquals(List.of("TWO_FACTOR_TURNED_ON", "RECOVERY_CODES_REPLACED", "TWO_FACTOR_TURNED_OFF"),
                jdbcClient.sql("""
                                SELECT type FROM action WHERE actor_id = ? AND type <> 'SIGNED_IN'
                                ORDER BY happened_at, id
                                """)
                        .param(user.id()).query(String.class).list());
    }

    @Test
    void wrongPasswordsShareTheLimitOfThePasswordChange() throws Exception {
        String token = turnOn(tokenOf(testUsers.addMember(false)));

        for (int i = 0; i < 3; i++) {
            for (String path : List.of(TWO_FACTOR, RECOVERY_CODES, DEACTIVATION)) {
                expectProblem(send(token, path, password(WRONG_PASSWORD)), 400, "wrong-password");
            }
        }
        expectProblem(changePassword(token, WRONG_PASSWORD), 400, "wrong-password");

        changePassword(token, TestUsers.PASSWORD).andExpect(status().isTooManyRequests());
        for (String path : List.of(TWO_FACTOR, RECOVERY_CODES, DEACTIVATION)) {
            send(token, path, password(TestUsers.PASSWORD)).andExpect(status().isTooManyRequests());
        }
        expectState(token, true, 10);
    }

    @Test
    void tenWrongCodesBlockTheAccountUntilItIsStartedAgainOrTurnedOff() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);
        String otherDevice = tokenOf(user);

        blockWithTenWrongCodes(token, otherDevice);
        String secret = start(otherDevice);
        expectProblem(confirm(token, TestCodes.WRONG), 400, "wrong-code");
        String newToken = confirm(token, TestCodes.current(secret))
                .andExpect(status().isOk())
                .andReturn().getResponse().getHeader(TOKEN);

        // Mistakes made before the right code don't count any more. These do, as at sign-in.
        for (int i = 0; i < 10; i++) {
            assertTrue(codeAttempts.tryStart(user.username()));
        }
        assertFalse(codeAttempts.tryStart(user.username()));
        send(newToken, DEACTIVATION, password(TestUsers.PASSWORD)).andExpect(status().isNoContent());
        assertTrue(codeAttempts.tryStart(user.username()));
    }

    /** Alternates between two devices, because the limit is that of the account. */
    private void blockWithTenWrongCodes(String token, String otherDevice) throws Exception {
        String secret = start(token);
        for (int i = 0; i < 10; i++) {
            expectProblem(confirm(i % 2 == 0 ? token : otherDevice, TestCodes.WRONG), 400, "wrong-code");
        }
        confirm(token, TestCodes.current(secret)).andExpect(status().isTooManyRequests());
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void nothingSecretIsLoggedEvenAtDebugLevel(CapturedOutput output) throws Exception {
        LoggingSystem logging = LoggingSystem.get(getClass().getClassLoader());
        List<String> secrets = new ArrayList<>(List.of(TestUsers.PASSWORD, "otpauth"));
        logging.setLogLevel("org.springframework.web", LogLevel.DEBUG);
        try {
            TestUser user = testUsers.addMember(false);
            String token = tokenOf(user);
            String secret = start(token);
            String code = TestCodes.current(secret);
            ResultActions confirmed = confirm(token, code).andExpect(status().isOk());
            secrets.add(secret);
            // In quotes or brackets, because the digits alone could be part of a time or an ID.
            secrets.add("\"" + code);
            secrets.add("=" + code);
            String recoveryCode = recoveryCodes(confirmed).getFirst();
            secrets.addAll(recoveryCodes(confirmed));
            mockMvc.perform(post(SESSION)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"username\": \"%s\", \"password\": \"%s\", \"code\": \"%s\"}"
                                    .formatted(user.username(), TestUsers.PASSWORD, recoveryCode)))
                    .andExpect(status().isOk());
        } finally {
            logging.setLogLevel("org.springframework.web", null);
        }

        // Proves that requests and responses were logged.
        assertTrue(output.getAll().contains("CodeRequest[]"));
        assertTrue(output.getAll().contains("SignInRequest[username="));
        assertTrue(output.getAll().contains("RecoveryCodesResponse[]"));
        for (String secret : secrets) {
            assertFalse(output.getAll().contains(secret));
        }
    }

    private String turnOn(String token) throws Exception {
        return confirm(token, TestCodes.current(start(token)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getHeader(TOKEN);
    }

    /** Returns the secret. */
    private String start(String token) throws Exception {
        return JsonPath.read(send(token, TWO_FACTOR, password(TestUsers.PASSWORD))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.secret");
    }

    private ResultActions confirm(String token, String code) throws Exception {
        return send(token, CONFIRMATION, "{\"code\": \"%s\"}".formatted(code));
    }

    private ResultActions changePassword(String token, String currentPassword) throws Exception {
        return mockMvc.perform(put("/api/v1/account/password")
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\": \"%s\", \"newPassword\": \"twelve-chars\"}".formatted(currentPassword)));
    }

    private ResultActions send(String token, String path, String body) throws Exception {
        return mockMvc.perform(post(path)
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private static String password(String password) {
        return "{\"password\": \"%s\"}".formatted(password);
    }

    private static List<String> recoveryCodes(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.recoveryCodes");
    }

    private void expectState(String token, boolean enabled, int recoveryCodesLeft) throws Exception {
        mockMvc.perform(get(TWO_FACTOR).header(TOKEN, token))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"enabled\": %s, \"recoveryCodesLeft\": %d}"
                        .formatted(enabled, recoveryCodesLeft), JsonCompareMode.STRICT));
    }

    /** The database has exactly the hashes of these codes, without hyphens. */
    private void expectStored(TestUser user, List<String> recoveryCodes) throws Exception {
        Set<String> hashes = new TreeSet<>();
        for (String code : recoveryCodes) {
            assertTrue(code.matches("[a-z2-9]{4}(-[a-z2-9]{4}){3}"), code);
            hashes.add(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(code.replace("-", "").getBytes(StandardCharsets.UTF_8))));
        }
        assertEquals(hashes, new TreeSet<>(
                jdbcClient.sql("SELECT encode(code_hash, 'hex') FROM recovery_code WHERE user_id = ?")
                        .param(user.id()).query(String.class).list()));
    }

    private static void expectProblem(ResultActions result, int status, String code) throws Exception {
        result.andExpect(status().is(status))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(jsonPath("$.code").value(code));
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post(SESSION)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
