package io.github.owncashflow.category;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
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
        UUID hobbies = add(member, "Hobbies", true);
        UUID otherPets = add(other, "Pets", false);

        list(member).andExpect(status().isOk()).andExpect(content().json("""
                [
                  {"id": "%s", "name": "Pets", "archived": false},
                  {"id": "%s", "name": "Hobbies", "archived": true}
                ]
                """.formatted(pets, hobbies), JsonCompareMode.STRICT));
        list(other).andExpect(status().isOk()).andExpect(content().json("""
                [{"id": "%s", "name": "Pets", "archived": false}]
                """.formatted(otherPets), JsonCompareMode.STRICT));
    }

    /** Adds a category to the household of the user. */
    private UUID add(TestUser user, String name, boolean archived) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, name, archived)
                        SELECT household_id, ?, ? FROM household_member WHERE user_id = ?
                        RETURNING id
                        """)
                .params(name, archived, user.id())
                .query(UUID.class).single();
    }

    private ResultActions list(TestUser user) throws Exception {
        String token = mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
        return mockMvc.perform(get("/api/v1/categories").header(TOKEN, token));
    }
}
