package io.github.owncashflow.household;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.UUID;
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
class MemberEndpointTest {

    private static final String SESSION = "/api/v1/session";
    private static final String MEMBERS = "/api/v1/household/members";
    private static final String TOKEN = "X-Auth-Token";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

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
                  {"userId": "%s", "username": "%s", "displayName": "Alex", "role": "OWNER", "active": true},
                  {"userId": "%s", "username": "%s", "displayName": "kim", "role": "MEMBER", "active": false},
                  {"userId": "%s", "username": "%s", "displayName": "Zoe", "role": "MEMBER", "active": true}
                ]
                """.formatted(owner.id(), owner.username(), kimId, kim, zoeId, zoe), JsonCompareMode.STRICT));
        list(otherToken)
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].userId").value(otherOwner.id().toString()))
                .andExpect(jsonPath("$[1].userId").value(otherId));
    }

    @Test
    void onlyTheOwnerAddsMembers() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        expectForbidden(add(token, uniqueUsername(), "Kim"), "not-allowed");

        list(token).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)));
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

    private ResultActions list(String token) throws Exception {
        return mockMvc.perform(get(MEMBERS).header(TOKEN, token));
    }

    private ResultActions add(String token, String username, String displayName) throws Exception {
        return mockMvc.perform(post(MEMBERS)
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\": \"%s\", \"displayName\": \"%s\"}".formatted(username, displayName)));
    }

    private String tokenOf(TestUser user) throws Exception {
        return signIn(user.username(), TestUsers.PASSWORD);
    }

    private String signIn(String username, String password) throws Exception {
        return mockMvc.perform(post(SESSION)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}".formatted(username, password)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
