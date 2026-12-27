package io.github.owncashflow.category;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.List;
import java.util.UUID;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class CategoryEndpointTest {

    private static final String TOKEN = "X-Auth-Token";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    void eachHouseholdSeesOnlyItsOwnCategoriesIncludingArchivedOnes() throws Exception {
        TestUser member = testUsers.addMember(false);
        TestUser other = testUsers.addMember(false);
        UUID pets = add(member, "Pets", false);
        UUID hobbies = add(member, "INCOME", "Hobbies", true);
        UUID otherPets = add(other, "Pets", false);
        UUID otherSalary = add(other, "INCOME", "Salary", false);

        list(tokenOf(member)).andExpect(status().isOk()).andExpect(content().json("""
                [
                  {"id": "%s", "kind": "SPENDING", "name": "Pets", "archived": false},
                  {"id": "%s", "kind": "INCOME", "name": "Hobbies", "archived": true}
                ]
                """.formatted(pets, hobbies), JsonCompareMode.STRICT));
        list(tokenOf(other)).andExpect(status().isOk()).andExpect(content().json("""
                [
                  {"id": "%s", "kind": "SPENDING", "name": "Pets", "archived": false},
                  {"id": "%s", "kind": "INCOME", "name": "Salary", "archived": false}
                ]
                """.formatted(otherPets, otherSalary), JsonCompareMode.STRICT));
    }

    @Test
    void everyMemberAddsRenamesArchivesAndRestoresCategories() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        String added = add(token, "INCOME", " Hobby ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("INCOME"))
                .andExpect(jsonPath("$.name").value("Hobby"))
                .andExpect(jsonPath("$.archived").value(false))
                .andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(added, "$.id"));

        // Each change keeps the other value.
        expectCategory(change(token, id, "{\"archived\": true}"), id, "Hobby", true);
        expectCategory(change(token, id, "{\"name\": \" Hobbies \"}"), id, "Hobbies", true);
        expectCategory(change(token, id, "{\"archived\": false}"), id, "Hobbies", false);
        // Its own name in another letter case is not taken. The kind can't be changed.
        expectCategory(change(token, id, "{\"name\": \"HOBBIES\", \"kind\": \"SPENDING\"}"), id, "HOBBIES", false);

        list(token).andExpect(content().json("""
                [{"id": "%s", "kind": "INCOME", "name": "HOBBIES", "archived": false}]
                """.formatted(id), JsonCompareMode.STRICT));
    }

    @Test
    void refusesNamesTheHouseholdAlreadyUses() throws Exception {
        TestUser member = testUsers.addMember(false);
        String token = tokenOf(member);
        add(member, "Їжа", false);
        add(member, "Hobbies", true);
        UUID pets = add(member, "Pets", false);

        for (ResultActions result : List.of(add(token, "їЖА"), change(token, pets, "{\"name\": \"їЖА\"}"))) {
            expectExists(result).andExpect(jsonPath("$.detail").value(not(containsString("archive"))));
        }
        for (ResultActions result : List.of(
                add(token, "hobbies"), change(token, pets, "{\"name\": \"hobbies\"}"))) {
            expectExists(result).andExpect(jsonPath("$.detail").value(containsString("Restore it from the archive")));
        }

        list(token).andExpect(jsonPath("$[*].name", contains("Їжа", "Hobbies", "Pets")));
    }

    @Test
    void theSameNameCanExistOnceInEachKind() throws Exception {
        TestUser member = testUsers.addMember(false);
        String token = tokenOf(member);
        add(member, "Gifts", true);

        add(token, "INCOME", "Gifts").andExpect(status().isCreated());
        UUID salary = add(member, "INCOME", "Salary", false);

        // The archived one is of the other kind, so restoring it would not help.
        for (ResultActions result : List.of(
                add(token, "INCOME", "gifts"), change(token, salary, "{\"name\": \"gifts\"}"))) {
            expectExists(result).andExpect(jsonPath("$.detail").value("This category already exists."));
        }
        list(token).andExpect(jsonPath("$[*].name", contains("Gifts", "Gifts", "Salary")));
    }

    @Test
    void refusesACategoryWithoutAKnownKind() throws Exception {
        String token = tokenOf(testUsers.addMember(false));

        for (String category : List.of(
                "{\"name\": \"Pets\"}",
                "{\"name\": \"Pets\", \"kind\": null}",
                "{\"name\": \"Pets\", \"kind\": \"REFUND\"}")) {
            addRaw(token, category).andExpect(status().isBadRequest());
        }

        list(token).andExpect(content().json("[]", JsonCompareMode.STRICT));
    }

    @Test
    void refusesInvalidNamesAndEmptyChanges() throws Exception {
        TestUser member = testUsers.addMember(false);
        String token = tokenOf(member);
        UUID pets = add(member, "Pets", false);
        String tooLong = "a".repeat(51);

        for (ResultActions result : List.of(
                add(token, " "),
                add(token, tooLong),
                change(token, pets, "{\"name\": \" \"}"),
                change(token, pets, "{\"name\": \"%s\"}".formatted(tooLong)))) {
            result.andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("The name must have 1 to 50 characters."));
        }
        change(token, pets, "{}").andExpect(status().isBadRequest());

        list(token).andExpect(jsonPath("$[*].name", contains("Pets")));
        add(token, "a".repeat(50)).andExpect(status().isCreated());
    }

    @Test
    void categoriesOfAnotherHouseholdAreNotFoundAndStayUnchanged() throws Exception {
        String token = tokenOf(testUsers.addMember(false));
        TestUser other = testUsers.addMember(false);
        UUID otherPets = add(other, "Pets", false);
        UUID otherSalary = add(other, "INCOME", "Salary", false);

        for (UUID foreign : List.of(otherPets, otherSalary)) {
            for (String change : List.of("{\"name\": \"Mine\"}", "{\"archived\": true}")) {
                change(token, foreign, change).andExpect(status().isNotFound());
            }
        }
        // The names are free here, although the other household uses them.
        add(token, "Pets").andExpect(status().isCreated());
        add(token, "INCOME", "Salary").andExpect(status().isCreated());

        list(tokenOf(other)).andExpect(content().json("""
                [
                  {"id": "%s", "kind": "SPENDING", "name": "Pets", "archived": false},
                  {"id": "%s", "kind": "INCOME", "name": "Salary", "archived": false}
                ]
                """.formatted(otherPets, otherSalary), JsonCompareMode.STRICT));
    }

    private static void expectCategory(ResultActions result, UUID id, String name, boolean archived)
            throws Exception {
        result.andExpect(status().isOk()).andExpect(content().json("""
                {"id": "%s", "kind": "INCOME", "name": "%s", "archived": %s}
                """.formatted(id, name, archived), JsonCompareMode.STRICT));
    }

    private static ResultActions expectExists(ResultActions result) throws Exception {
        return result.andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("category-exists"));
    }

    private ResultActions add(String token, String name) throws Exception {
        return add(token, "SPENDING", name);
    }

    private ResultActions add(String token, String kind, String name) throws Exception {
        return addRaw(token, "{\"kind\": \"%s\", \"name\": \"%s\"}".formatted(kind, name));
    }

    private ResultActions addRaw(String token, String category) throws Exception {
        return mockMvc.perform(post(categoriesOf(token))
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(category));
    }

    private ResultActions change(String token, UUID id, String body) throws Exception {
        return mockMvc.perform(patch(categoriesOf(token) + "/{id}", id)
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    /** Adds a category for spendings to the household of the user. */
    private UUID add(TestUser user, String name, boolean archived) {
        return add(user, "SPENDING", name, archived);
    }

    private UUID add(TestUser user, String kind, String name, boolean archived) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, kind, name, archived)
                        SELECT household_id, ?, ?, ? FROM household_member WHERE user_id = ?
                        RETURNING id
                        """)
                .params(kind, name, archived, user.id())
                .query(UUID.class).single();
    }

    private ResultActions list(String token) throws Exception {
        return mockMvc.perform(get(categoriesOf(token)).header(TOKEN, token));
    }

    private String categoriesOf(String token) throws Exception {
        return TestUsers.householdPath(mockMvc, token) + "/categories";
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
