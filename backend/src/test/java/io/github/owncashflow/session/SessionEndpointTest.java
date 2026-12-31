package io.github.owncashflow.session;

import static org.hamcrest.Matchers.blankOrNullString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.session.web.http.SessionRepositoryFilter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class SessionEndpointTest {

    private static final String SESSION = "/api/v1/session";
    private static final String TOKEN = "X-Auth-Token";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SessionService sessionService;

    @Autowired
    private SessionRepositoryFilter<?> sessionFilter;

    @Autowired
    private JdbcClient jdbcClient;

    @MockitoSpyBean
    private PasswordEncoder passwordEncoder;

    @Test
    void signsInWithAnyLetterCaseAndOut() throws Exception {
        TestUser user = testUsers.addMember(false);
        String expected = """
                {
                  "user": {"id": "%s", "username": "%s", "displayName": "Alex"},
                  "passwordChangeRequired": false,
                  "household": {"name": "Our home", "baseCurrency": "EUR", "role": "MEMBER",
                                "logEnabled": true, "logNoticeRequired": true}
                }
                """.formatted(user.id(), user.username());

        String token = signIn(user.username().toUpperCase(Locale.ROOT), TestUsers.PASSWORD)
                .andExpect(status().isOk())
                .andExpect(content().json(expected))
                .andReturn().getResponse().getHeader(TOKEN);
        mockMvc.perform(get(SESSION).header(TOKEN, token))
                .andExpect(status().isOk())
                .andExpect(content().json(expected));

        mockMvc.perform(delete(SESSION).header(TOKEN, token)).andExpect(status().isNoContent());
        expectSignedOut(token);
    }

    @Test
    void householdIsNullBeforeSetup() throws Exception {
        TestUser user = testUsers.add(true);

        signIn(user.username(), TestUsers.PASSWORD)
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {
                          "user": {"id": "%s", "username": "%s", "displayName": "Alex"},
                          "passwordChangeRequired": true,
                          "minPasswordLength": 12,
                          "household": null
                        }
                        """.formatted(user.id(), user.username()), JsonCompareMode.STRICT));
    }

    @Test
    void wrongCredentialsAndInactiveAccountsLookTheSame() throws Exception {
        TestUser active = testUsers.addMember(false);
        TestUser inactive = testUsers.addMember(false);
        testUsers.deactivate(inactive);

        expectRejected("nobody", TestUsers.PASSWORD);
        // PostgreSQL would refuse this character with an error.
        expectRejected("nobody\\u0000", TestUsers.PASSWORD);
        expectRejected(active.username(), "a-wrong-password");
        expectRejected(inactive.username(), TestUsers.PASSWORD);
    }

    /** Checking the password takes nearly all the time, so it has to happen once in each case, at the same cost. */
    private void expectRejected(String username, String password) throws Exception {
        clearInvocations(passwordEncoder);
        signIn(username, password)
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(content().json("""
                        {
                          "title": "Unauthorized",
                          "status": 401,
                          "detail": "Wrong username or password."
                        }
                        """, JsonCompareMode.STRICT));
        verify(passwordEncoder).matches(eq(password), startsWith("{bcrypt}$2a$10$"));
    }

    @Test
    void tenFailedAttemptsBlockOnlyThatUsername() throws Exception {
        TestUser user = testUsers.addMember(false);
        TestUser other = testUsers.addMember(false);
        String token = tokenOf(user);

        // The success above and those in between neither count nor clear the failures.
        failToSignIn(user.username(), 9);
        tokenOf(user);
        failToSignIn(user.username().toUpperCase(Locale.ROOT), 1);
        expectBlocked(user.username());
        expectBlocked(user.username().toUpperCase(Locale.ROOT));

        String unknown = "unknown-" + user.username();
        failToSignIn(unknown, 10);
        expectBlocked(unknown);

        mockMvc.perform(get(SESSION).header(TOKEN, token)).andExpect(status().isOk());
        tokenOf(other);
    }

    private void failToSignIn(String username, int times) throws Exception {
        for (int i = 0; i < times; i++) {
            signIn(username, "a-wrong-password").andExpect(status().isUnauthorized());
        }
    }

    private void expectBlocked(String username) throws Exception {
        signIn(username, TestUsers.PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(header().doesNotExist(TOKEN))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(content().json("""
                        {
                          "title": "Too Many Requests",
                          "status": 429,
                          "detail": "Too many failed attempts. Try again later."
                        }
                        """, JsonCompareMode.STRICT));
    }

    @Test
    void aMissingOrEmptyPasswordIsABadRequest() throws Exception {
        mockMvc.perform(post(SESSION).contentType(MediaType.APPLICATION_JSON).content("{\"username\": \"owner\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
        signIn("owner", "")
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void deactivationAppliesToTheNextRequest() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);

        testUsers.deactivate(user);

        expectSignedOut(token);
    }

    @Test
    void aSessionEnds30DaysAfterItsLastUse() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        setLastUse(token, Duration.ofDays(29));
        mockMvc.perform(get(SESSION).header(TOKEN, token)).andExpect(status().isOk());
        // Works only if the request above counted as a use.
        long lastUse = jdbcClient.sql("SELECT last_access_time FROM spring_session WHERE session_id = ?")
                .param(token).query(Long.class).single();
        assertEquals(0, Duration.ofMillis(System.currentTimeMillis() - lastUse).toDays());

        setLastUse(token, Duration.ofDays(30));
        expectSignedOut(token);
    }

    private void setLastUse(String token, Duration ago) {
        jdbcClient.sql("UPDATE spring_session SET last_access_time = ? WHERE session_id = ?")
                .params(System.currentTimeMillis() - ago.toMillis(), token)
                .update();
    }

    @Test
    void aSessionHoldsOnlyTheUserId() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);

        List<Map<String, Object>> attributes = jdbcClient.sql("""
                        SELECT s.principal_name, a.attribute_name
                        FROM spring_session s
                        JOIN spring_session_attributes a ON a.session_primary_id = s.primary_id
                        WHERE s.session_id = ?
                        """)
                .param(token).query().listOfRows();

        assertEquals(1, attributes.size());
        assertEquals(user.id().toString(), attributes.getFirst().get("principal_name"));
    }

    /** Otherwise a reset that waits for the lock on the user would miss the session. */
    @Test
    void aNewSessionIsStoredBeforeTheUserIsUnlocked() throws Exception {
        TestUser user = testUsers.addMember(false);
        String hash = userRepository.findCredentials(user.username()).orElseThrow().passwordHash();
        AtomicLong stored = new AtomicLong();

        sessionFilter.doFilter(new MockHttpServletRequest(), new MockHttpServletResponse(), (request, response) -> {
            sessionService.start(user.id(), hash, null, (HttpServletRequest) request);
            stored.set(jdbcClient.sql("SELECT count(*) FROM spring_session WHERE principal_name = ?")
                    .param(user.id().toString()).query(Long.class).single());
        });

        assertEquals(1, stored.get());
    }

    /** The log would otherwise miss who signed in. */
    @Test
    void nobodyIsSignedInOrOutWithoutARecord() throws Exception {
        TestUser user = testUsers.addMember(false);
        String token = tokenOf(user);

        jdbcClient.sql("ALTER TABLE action ADD CONSTRAINT refused CHECK (actor_id <> '%s') NOT VALID"
                .formatted(user.id())).update();
        try {
            assertThrows(ServletException.class, () -> signIn(user.username(), TestUsers.PASSWORD));
            assertThrows(ServletException.class, () -> mockMvc.perform(delete(SESSION).header(TOKEN, token)));
        } finally {
            jdbcClient.sql("ALTER TABLE action DROP CONSTRAINT refused").update();
        }

        assertEquals(List.of(token), jdbcClient.sql("SELECT session_id FROM spring_session WHERE principal_name = ?")
                .param(user.id().toString()).query(String.class).list());
    }

    @Test
    void sessionCookiesAreIgnored() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        mockMvc.perform(get(SESSION).cookie(new Cookie("SESSION", token), new Cookie("JSESSIONID", token)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void signingInReplacesTheSessionOfTheRequest() throws Exception {
        TestUser user = testUsers.addMember(false);
        String oldToken = tokenOf(user);

        mockMvc.perform(signInRequest(user.username(), TestUsers.PASSWORD).header(TOKEN, oldToken))
                .andExpect(status().isOk())
                .andExpect(header().string(TOKEN, not(oldToken)));

        expectSignedOut(oldToken);
    }

    private void expectSignedOut(String token) throws Exception {
        mockMvc.perform(get(SESSION).header(TOKEN, token))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401));
    }

    private String tokenOf(TestUser user) throws Exception {
        return signIn(user.username(), TestUsers.PASSWORD)
                .andExpect(header().string(TOKEN, not(blankOrNullString())))
                .andReturn().getResponse().getHeader(TOKEN);
    }

    private ResultActions signIn(String username, String password) throws Exception {
        return mockMvc.perform(signInRequest(username, password));
    }

    private static MockHttpServletRequestBuilder signInRequest(
            String username, String password) {
        return post(SESSION)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"password\": \"%s\"}".formatted(username, password));
    }
}
