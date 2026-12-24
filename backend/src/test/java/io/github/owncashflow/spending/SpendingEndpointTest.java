package io.github.owncashflow.spending;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class SpendingEndpointTest {

    private static final String SPENDINGS = "/api/v1/spendings";
    private static final String TOKEN = "X-Auth-Token";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Autowired
    private JdbcClient jdbcClient;

    /** A member called Alex, of a household with the base currency EUR. */
    private TestUser member;
    private String token;

    @BeforeEach
    void signIn() throws Exception {
        member = testUsers.addMember(false);
        token = tokenOf(member);
    }

    @Test
    void storesAForeignSpendingAsEntered() throws Exception {
        UUID category = addCategory(member, "Eating out", false);

        String added = add(token, """
                {"spentOn": "2026-12-20", "amount": "1000", "currency": "CZK",
                 "exchangeRate": "25.30", "rateDirection": "FROM_BASE",
                 "categoryId": "%s", "paidBy": "%s", "note": " Pizza "}
                """.formatted(category, member.id()))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        String expected = """
                {"id": "%s", "spentOn": "2026-12-20", "amount": "1000.00", "currency": "CZK",
                 "exchangeRate": "25.3", "rateDirection": "FROM_BASE", "baseAmount": "39.53",
                 "category": {"id": "%s", "name": "Eating out"},
                 "paidBy": {"userId": "%s", "displayName": "Alex"}, "note": "Pizza"}
                """.formatted(JsonPath.<String>read(added, "$.id"), category, member.id());
        recent(token).andExpect(status().isOk())
                .andExpect(content().json("[" + expected + "]", JsonCompareMode.STRICT))
                .andExpect(content().json("[" + added + "]", JsonCompareMode.STRICT));
    }

    @ParameterizedTest
    @CsvSource(nullValues = "missing", value = {
            "missing, missing", "'\"exchangeRate\": \"1.0\",', '\"rateDirection\": \"TO_BASE\",'"})
    void theBaseCurrencyNeedsNoRate(String rate, String direction) throws Exception {
        add(token, """
                {"spentOn": "%s", "amount": "8.5", "currency": "EUR", %s %s "paidBy": "%s", "note": "Parcel"}
                """.formatted(LocalDate.now().plusDays(1), rate == null ? "" : rate,
                        direction == null ? "" : direction, member.id()))
                .andExpect(status().isCreated())
                .andExpect(content().json("""
                        {"amount": "8.50", "exchangeRate": "1", "rateDirection": "TO_BASE", "baseAmount": "8.50",
                         "category": null, "note": "Parcel"}
                        """));
    }

    @Test
    void theBaseCurrencyStaysUsableAfterItLeftTheList() throws Exception {
        jdbcClient.sql("""
                        UPDATE household SET base_currency = 'DEM'
                        WHERE id = (SELECT household_id FROM household_member WHERE user_id = ?)
                        """)
                .param(member.id()).update();

        add(token, """
                {"spentOn": "2026-12-20", "amount": "8.50", "currency": "DEM", "paidBy": "%s", "note": "Parcel"}
                """.formatted(member.id()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.baseAmount").value("8.50"));
    }

    /** Each case replaces one field of a valid request with raw JSON. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
            "amount        | 100",
            "amount        | 12.5",
            "amount        | \"1e3\"",
            "amount        | \"0\"",
            "amount        | \"1.234\"",
            "amount        | null",
            "exchangeRate  | 0.92",
            "exchangeRate  | \"0\"",
            "exchangeRate  | null",
            "rateDirection | null",
            "rateDirection | \"SIDEWAYS\"",
            // The rate and direction of the request don't fit the base currency.
            "currency      | \"EUR\"",
            "currency      | \"DEM\"",
            "currency      | \"usd\"",
            "spentOn       | \"1999-12-31\"",
            "spentOn       | \"DAY_AFTER_TOMORROW\"",
            "spentOn       | null",
            "paidBy        | null",
            "note          | null",
            "note          | \" \"",
            "note          | \"Pizza\\u0000\"",
            "note          | \"TOO_LONG\"",
    })
    void refusesInvalidSpendings(String field, String value) throws Exception {
        String valid = """
                {"spentOn": "2000-01-01", "amount": "100", "currency": "USD", "exchangeRate": "0.92",
                 "rateDirection": "TO_BASE", "categoryId": null, "paidBy": "%s", "note": "Pizza"}
                """.formatted(member.id());
        String invalid = valid.replaceFirst(
                "\"" + field + "\": (null|\"[^\"]*\")",
                Matcher.quoteReplacement("\"" + field + "\": " + value
                        .replace("DAY_AFTER_TOMORROW", LocalDate.now().plusDays(2).toString())
                        .replace("TOO_LONG", "a".repeat(501))));

        add(token, invalid)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));

        recent(token).andExpect(jsonPath("$", hasSize(0)));
        add(token, valid).andExpect(status().isCreated());
    }

    @Test
    void acceptsAnArchivedCategoryAndAnInactiveMember() throws Exception {
        UUID archived = addCategory(member, "Hobbies", true);
        TestUser inactive = testUsers.add(false);
        jdbcClient.sql("""
                        INSERT INTO household_member (household_id, user_id, role)
                        SELECT household_id, ?, 'MEMBER' FROM household_member WHERE user_id = ?
                        """)
                .params(inactive.id(), member.id()).update();
        testUsers.deactivate(inactive);

        add(token, inEuros("2026-12-20", archived, inactive.id()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category.name").value("Hobbies"))
                .andExpect(jsonPath("$.paidBy.userId").value(inactive.id().toString()));
    }

    @Test
    void recentAreTheLast20EnteredWhateverTheirDate() throws Exception {
        UUID category = addCategory(member, "Groceries", false);
        for (int day = 21; day >= 1; day--) {
            add(token, inEuros("2026-12-%02d".formatted(day), category, member.id()))
                    .andExpect(status().isCreated());
        }

        recent(token)
                .andExpect(jsonPath("$", hasSize(20)))
                .andExpect(jsonPath("$[0].spentOn").value("2026-12-01"))
                .andExpect(jsonPath("$[19].spentOn").value("2026-12-20"));
    }

    @Test
    void listsTheSpendingsOfARangeNewestDateFirst() throws Exception {
        UUID category = addCategory(member, "Groceries", false);
        for (String day : new String[] {"2026-11-30", "2026-12-01", "2026-12-31", "2026-12-20", "2027-01-01"}) {
            insert(member, category, day, "1");
        }
        insert(member, category, "2026-12-20", "2");

        between(token, "2026-12-01", "2026-12-31")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].spentOn", contains("2026-12-31", "2026-12-20", "2026-12-20", "2026-12-01")))
                // On the same day, the last one entered comes first.
                .andExpect(jsonPath("$[1].amount").value("2.00"))
                .andExpect(jsonPath("$[1].category.name").value("Groceries"));
    }

    @ParameterizedTest
    @CsvSource({
            "from=2026-12-01, 400",
            "to=2026-12-31, 400",
            "from=2026-12-01&to=2026-12-32, 400",
            "from=2026-12-02&to=2026-12-01, 400",
            "from=2026-12-01&to=2026-12-01, 200",
            "from=2024-01-01&to=2024-12-31, 200",
            "from=2024-01-01&to=2025-01-01, 400",
    })
    void aRangeNeedsBothDatesAndHasAtMost366Days(String query, int expected) throws Exception {
        ResultActions answer = mockMvc.perform(get(SPENDINGS + "?" + query).header(TOKEN, token))
                .andExpect(status().is(expected));
        if (expected == 400) {
            answer.andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
        }
    }

    @Test
    void eachHouseholdSeesAndUsesOnlyItsOwn() throws Exception {
        TestUser other = testUsers.addMember(false);
        String otherToken = tokenOf(other);
        UUID category = addCategory(member, "Pets", false);
        UUID otherCategory = addCategory(other, "Pets", false);
        add(token, inEuros("2026-12-20", category, member.id())).andExpect(status().isCreated());

        recent(otherToken).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        // The same answers, so that nobody learns whether an ID exists in another household.
        for (UUID foreignOrUnknown : new UUID[] {otherCategory, UUID.randomUUID()}) {
            add(token, inEuros("2026-12-20", foreignOrUnknown, member.id()))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("Your household has no such category."));
        }
        for (UUID foreignOrUnknown : new UUID[] {other.id(), UUID.randomUUID()}) {
            add(token, inEuros("2026-12-20", category, foreignOrUnknown))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("Your household has no such member."));
        }

        add(otherToken, inEuros("2026-12-20", otherCategory, other.id())).andExpect(status().isCreated());
        for (ResultActions own : List.of(recent(token), between(token, "2026-12-01", "2026-12-31"))) {
            own.andExpect(jsonPath("$[*].paidBy.userId", contains(member.id().toString())));
        }
        for (ResultActions own : List.of(recent(otherToken), between(otherToken, "2026-12-01", "2026-12-31"))) {
            own.andExpect(jsonPath("$[*].paidBy.userId", contains(other.id().toString())));
        }
    }

    @Test
    void theLastRateOfEachForeignCurrencyIsThatOfTheLatestDateInTheOwnHousehold() throws Exception {
        TestUser other = testUsers.addMember(false);
        String otherToken = tokenOf(other);
        LocalDate today = LocalDate.now();
        LocalDate twoYearsAgo = today.minusYears(2);
        addForeign(token, member, today, "CZK", "25.10", "FROM_BASE");
        addForeign(token, member, today, "CZK", "25.30", "FROM_BASE");
        // Entered last, but for an earlier day.
        addForeign(token, member, today.minusDays(9), "CZK", "0.04", "TO_BASE");
        addForeign(token, member, twoYearsAgo.plusDays(1), "USD", "0.92", "TO_BASE");
        // Too old to suggest.
        addForeign(token, member, twoYearsAgo.minusDays(1), "GBP", "1.15", "TO_BASE");
        add(token, """
                {"spentOn": "%s", "amount": "5", "currency": "EUR", "paidBy": "%s", "note": "Parcel"}
                """.formatted(today, member.id())).andExpect(status().isCreated());
        addForeign(otherToken, other, today, "CZK", "24", "FROM_BASE");
        addForeign(otherToken, other, today, "PLN", "4.2", "FROM_BASE");

        rates(token).andExpect(status().isOk()).andExpect(content().json("""
                [{"currency": "CZK", "rate": "25.3", "direction": "FROM_BASE", "spentOn": "%s"},
                 {"currency": "USD", "rate": "0.92", "direction": "TO_BASE", "spentOn": "%s"}]
                """.formatted(today, twoYearsAgo.plusDays(1)), JsonCompareMode.STRICT));
        rates(otherToken).andExpect(status().isOk()).andExpect(content().json("""
                [{"currency": "CZK", "rate": "24", "direction": "FROM_BASE", "spentOn": "%1$s"},
                 {"currency": "PLN", "rate": "4.2", "direction": "FROM_BASE", "spentOn": "%1$s"}]
                """.formatted(today), JsonCompareMode.STRICT));
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void notesStayOutOfTheLog(CapturedOutput output) throws Exception {
        String secret = "Surprise" + UUID.randomUUID().toString().replace("-", "");
        String body = """
                {"spentOn": "2026-12-20", "amount": "%s", "currency": "EUR", "paidBy": "%s", "note": %s}
                """;

        add(token, body.formatted("5", member.id(), "\"" + secret + "\"")).andExpect(status().isCreated());
        add(token, body.formatted("0", member.id(), "\"" + secret + "\"")).andExpect(status().isBadRequest());
        // Jackson's message about this contains the note.
        add(token, body.formatted("5", member.id(), secret)).andExpect(status().isBadRequest());
        // An unexpected error of the database would be logged with its message.
        Exception exception = assertThrows(DataIntegrityViolationException.class, () -> jdbcClient.sql("""
                        INSERT INTO spending (household_id, paid_by, spent_on, amount, currency, exchange_rate,
                                              rate_direction, base_amount, note)
                        SELECT household_id, user_id, '2026-12-20', -1, 'EUR', 1, 'TO_BASE', 1, ?
                        FROM household_member WHERE user_id = ?
                        """)
                .params(secret, member.id()).update());

        assertFalse(exception.getMessage().contains(secret), "The database error contains the note.");
        assertFalse(output.getAll().contains(secret), "The log contains the note.");
    }

    private static String inEuros(String date, UUID categoryId, UUID paidBy) {
        return """
                {"spentOn": "%s", "amount": "43.10", "currency": "EUR", "categoryId": "%s", "paidBy": "%s"}
                """.formatted(date, categoryId, paidBy);
    }

    private void addForeign(
            String token, TestUser payer, LocalDate date, String currency, String rate, String direction) throws Exception {
        add(token, """
                {"spentOn": "%s", "amount": "100", "currency": "%s", "exchangeRate": "%s", "rateDirection": "%s",
                 "paidBy": "%s", "note": "Pizza"}
                """.formatted(date, currency, rate, direction, payer.id())).andExpect(status().isCreated());
    }

    private ResultActions rates(String token) throws Exception {
        return mockMvc.perform(get("/api/v1/exchange-rates").header(TOKEN, token));
    }

    private ResultActions add(String token, String spending) throws Exception {
        return mockMvc.perform(post(SPENDINGS)
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(spending));
    }

    private ResultActions recent(String token) throws Exception {
        return mockMvc.perform(get(SPENDINGS + "/recent").header(TOKEN, token));
    }

    private ResultActions between(String token, String from, String to) throws Exception {
        return mockMvc.perform(get(SPENDINGS).param("from", from).param("to", to).header(TOKEN, token));
    }

    /** Past the API, which refuses dates after tomorrow. */
    private void insert(TestUser payer, UUID category, String date, String amount) {
        jdbcClient.sql("""
                        INSERT INTO spending (household_id, paid_by, category_id, spent_on, amount, currency,
                                              exchange_rate, rate_direction, base_amount)
                        SELECT household_id, user_id, :category, :date::date, :amount::numeric, 'EUR',
                               1, 'TO_BASE', :amount::numeric
                        FROM household_member WHERE user_id = :payer
                        """)
                .param("category", category)
                .param("date", date)
                .param("amount", amount)
                .param("payer", payer.id())
                .update();
    }

    /** Adds a category to the household of the user. */
    private UUID addCategory(TestUser user, String name, boolean archived) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, name, archived)
                        SELECT household_id, ?, ? FROM household_member WHERE user_id = ?
                        RETURNING id
                        """)
                .params(name, archived, user.id())
                .query(UUID.class).single();
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
