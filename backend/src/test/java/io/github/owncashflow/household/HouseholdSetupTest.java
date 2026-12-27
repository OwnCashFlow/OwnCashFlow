package io.github.owncashflow.household;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class HouseholdSetupTest {

    private static final String SESSION = "/api/v1/session";
    private static final String CURRENCIES = "/api/v1/currencies";
    private static final String TOKEN = "X-Auth-Token";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    void makesThePersonTheOwnerOfTheNewHousehold() throws Exception {
        String token = tokenOf(testUsers.add(false));

        setUp(token, " Our home ", "CHF", " Sam ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(content().json("""
                        {"name": "Our home", "baseCurrency": "CHF", "role": "OWNER"}
                        """));

        mockMvc.perform(get(SESSION).header(TOKEN, token))
                .andExpect(content().json("""
                        {
                          "user": {"displayName": "Sam"},
                          "household": {"name": "Our home", "baseCurrency": "CHF", "role": "OWNER"}
                        }
                        """));
        expectForbidden(setUp(token, "Another home", "EUR", "Sam"), "not-allowed");
    }

    @Test
    void listsCurrentCurrenciesBeforeAndAfterSetup() throws Exception {
        for (TestUser user : List.of(testUsers.add(false), testUsers.addMember(false))) {
            mockMvc.perform(get(CURRENCIES).header(TOKEN, tokenOf(user)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[*].code", hasItems("CHF", "EUR", "JPY", "USD")))
                    // The former German mark, gold and "no currency".
                    .andExpect(jsonPath("$[*].code", not(hasItems("DEM"))))
                    .andExpect(jsonPath("$[*].code", not(hasItems("XAU"))))
                    .andExpect(jsonPath("$[*].code", not(hasItems("XXX"))))
                    .andExpect(jsonPath("$[?(@.code == 'JPY')].decimals").value(0))
                    .andExpect(jsonPath("$[?(@.code == 'EUR')].decimals").value(2))
                    .andExpect(jsonPath("$[?(@.code == 'KWD')].decimals").value(3));
        }
    }

    @Test
    void comesAfterThePasswordChange() throws Exception {
        String token = tokenOf(testUsers.add(true));

        expectForbidden(mockMvc.perform(get(CURRENCIES).header(TOKEN, token)), "password-change-required");
        expectForbidden(setUp(token, "Our home", "EUR", "Sam"), "password-change-required");
    }

    @Test
    void refusesInvalidNamesAndUnknownCurrencies() throws Exception {
        String token = tokenOf(testUsers.add(false));

        expectInvalid(setUp(token, " ", "EUR", "Sam"), "household name");
        expectInvalid(setUp(token, "a".repeat(101), "EUR", "Sam"), "household name");
        expectInvalid(setUp(token, "Our home", "EUR", " "), "Your name");
        expectInvalid(setUp(token, "Our home", "EUR", "a".repeat(51)), "Your name");
        // PostgreSQL would refuse both with an error.
        expectInvalid(setUp(token, "Our\\u0000home", "EUR", "Sam"), "household name");
        expectInvalid(setUp(token, "Our home", "EUR", "Sam\\ud83d"), "Your name");
        expectInvalid(setUp(token, "Our home", "eur", "Sam"), "currency");
        expectInvalid(setUp(token, "Our home", "DEM", "Sam"), "currency");

        // The longest names, in characters that Java counts twice. Also shows that nothing was created above.
        setUp(token, "🏠".repeat(100), "EUR", "🦊".repeat(50)).andExpect(status().isCreated());
    }

    @Test
    void onlyOneOfTwoSimultaneousSetupsCreatesAHousehold() throws Exception {
        TestUser user = testUsers.add(false);
        String token = tokenOf(user);
        String home = "Home " + UUID.randomUUID();

        List<Callable<MockHttpServletResponse>> setups = List.of(
                () -> setUp(token, home, "EUR", "EUR person").andReturn().getResponse(),
                () -> setUp(token, home, "USD", "USD person").andReturn().getResponse());
        int created = 0;
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            for (Future<MockHttpServletResponse> result : executor.invokeAll(setups)) {
                MockHttpServletResponse response = result.get();
                if (response.getStatus() == 201) {
                    created++;
                } else {
                    assertEquals(403, response.getStatus());
                    assertTrue(response.getContentAsString().contains("\"not-allowed\""));
                }
            }
        }

        assertEquals(1, created);
        // Nothing is left of the refused one, neither a household nor the display name.
        String currency = jdbcClient.sql("SELECT base_currency FROM household WHERE name = ?")
                .param(home).query(String.class).single();
        mockMvc.perform(get(SESSION).header(TOKEN, token))
                .andExpect(jsonPath("$.household.baseCurrency").value(currency))
                .andExpect(jsonPath("$.user.displayName").value(currency + " person"));
    }

    @Test
    void createsStarterCategoriesInTheLanguageOfTheRequest() throws Exception {
        String english = tokenOf(testUsers.add(false));
        String ukrainian = tokenOf(testUsers.add(false));

        setUp(english, "Our home", "EUR", "Sam", "\"en\"").andExpect(status().isCreated());
        setUp(ukrainian, "Our home", "UAH", "Sam", "\"uk\"").andExpect(status().isCreated());

        mockMvc.perform(get(categoriesOf(english)).header(TOKEN, english))
                .andExpect(jsonPath("$[?(@.kind == 'SPENDING')].name", containsInAnyOrder(
                        "Clothing", "Eating out", "Education", "Entertainment", "Gifts", "Groceries",
                        "Health", "Household", "Housing", "Pets", "Transport", "Travel")))
                .andExpect(jsonPath("$[?(@.kind == 'INCOME')].name", containsInAnyOrder(
                        "Benefits", "Gifts", "Interest", "Salary", "Sales", "Side job")));
        mockMvc.perform(get(categoriesOf(ukrainian)).header(TOKEN, ukrainian))
                .andExpect(jsonPath("$[?(@.kind == 'SPENDING')].name", containsInAnyOrder(
                        "Одяг", "Кафе й ресторани", "Освіта", "Розваги", "Подарунки", "Продукти",
                        "Здоров’я", "Побут", "Житло", "Домашні улюбленці", "Транспорт", "Подорожі")))
                .andExpect(jsonPath("$[?(@.kind == 'INCOME')].name", containsInAnyOrder(
                        "Соціальні виплати", "Подарунки", "Відсотки", "Зарплата", "Продаж речей", "Підробіток")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"null", "\"de\"", "\"EN\"", "0"})
    void refusesOtherLanguages(String language) throws Exception {
        String token = tokenOf(testUsers.add(false));

        setUp(token, "Our home", "EUR", "Sam", language)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));

        mockMvc.perform(get(SESSION).header(TOKEN, token)).andExpect(jsonPath("$.household").isEmpty());
    }

    private static void expectForbidden(ResultActions result, String code) throws Exception {
        result.andExpect(status().isForbidden())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value(code));
    }

    private static void expectInvalid(ResultActions result, String reason) throws Exception {
        result.andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(containsString(reason)));
    }

    private ResultActions setUp(String token, String name, String baseCurrency, String ownerDisplayName)
            throws Exception {
        return setUp(token, name, baseCurrency, ownerDisplayName, "\"en\"");
    }

    /** The language is raw JSON, so that it can be something else than text. */
    private ResultActions setUp(
            String token, String name, String baseCurrency, String ownerDisplayName, String language) throws Exception {
        return mockMvc.perform(post("/api/v1/households")
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name": "%s", "baseCurrency": "%s", "ownerDisplayName": "%s", "language": %s}
                        """.formatted(name, baseCurrency, ownerDisplayName, language)));
    }

    private String categoriesOf(String token) throws Exception {
        return TestUsers.householdPath(mockMvc, token) + "/categories";
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post(SESSION)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
