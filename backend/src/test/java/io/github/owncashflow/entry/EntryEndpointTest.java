package io.github.owncashflow.entry;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.logging.LogLevel;
import org.springframework.boot.logging.LoggingSystem;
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
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class EntryEndpointTest {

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
    void storesAForeignEntryAsEntered() throws Exception {
        UUID category = addCategory(member, "Eating out", false);

        String added = add(token, """
                {"date": "2026-12-20", "amount": "1000", "currency": "CZK",
                 "exchangeRate": "25.30", "rateDirection": "FROM_BASE",
                 "categoryId": "%s", "memberId": "%s", "note": " Pizza "}
                """.formatted(category, member.id()))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        String expected = """
                {"id": "%s", "date": "2026-12-20", "amount": "1000.00", "currency": "CZK",
                 "exchangeRate": "25.3", "rateDirection": "FROM_BASE", "baseAmount": "39.53",
                 "category": {"id": "%s", "name": "Eating out"},
                 "member": {"userId": "%s", "displayName": "Alex"}, "note": "Pizza"}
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
                {"date": "%s", "amount": "8.5", "currency": "EUR", %s %s "memberId": "%s", "note": "Parcel"}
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
                {"date": "2026-12-20", "amount": "8.50", "currency": "DEM", "memberId": "%s", "note": "Parcel"}
                """.formatted(member.id()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.baseAmount").value("8.50"));
    }

    /** Each case replaces one field of a valid request with raw JSON. MoneyTest has more invalid amounts and rates. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '`', value = {
            "amount        | 100",
            "amount        | 12.5",
            "amount        | \"1.234\"",
            "amount        | null",
            "exchangeRate  | 0.92",
            "exchangeRate  | null",
            "rateDirection | null",
            "rateDirection | \"SIDEWAYS\"",
            // The rate and direction of the request don't fit the base currency.
            "currency      | \"EUR\"",
            "currency      | \"DEM\"",
            "currency      | \"usd\"",
            "date          | \"1999-12-31\"",
            "date          | \"DAY_AFTER_TOMORROW\"",
            "date          | null",
            "memberId      | null",
            "note          | null",
            "note          | \" \"",
            "note          | \"Pizza\\u0000\"",
            "note          | \"TOO_LONG\"",
    })
    void refusesInvalidEntries(String field, String value) throws Exception {
        String valid = """
                {"date": "2000-01-01", "amount": "100", "currency": "USD", "exchangeRate": "0.92",
                 "rateDirection": "TO_BASE", "categoryId": null, "memberId": "%s", "note": "Pizza"}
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
    void refusesACategoryForIncome() throws Exception {
        String entry = added(token, inEuros("2026-12-20", addCategory(member, "Gifts", false), member.id()));
        String withIncome = inEuros("2026-12-20", addCategory(member, "INCOME", "Gifts", false), member.id());

        for (ResultActions answer : List.of(
                add(token, withIncome), change(token, JsonPath.read(entry, "$.id"), withIncome))) {
            answer.andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("This category is not for spendings."));
        }

        recent(token).andExpect(content().json("[" + entry + "]", JsonCompareMode.STRICT));
    }

    @Test
    void acceptsAnArchivedCategoryAndAnInactiveMember() throws Exception {
        UUID archived = addCategory(member, "Hobbies", true);
        TestUser inactive = addToHouseholdOf(member);
        testUsers.deactivate(inactive);

        add(token, inEuros("2026-12-20", archived, inactive.id()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category.name").value("Hobbies"))
                .andExpect(jsonPath("$.member.userId").value(inactive.id().toString()));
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
                .andExpect(jsonPath("$[0].date").value("2026-12-01"))
                .andExpect(jsonPath("$[19].date").value("2026-12-20"));
    }

    @Test
    void listsTheEntriesOfARangeNewestDateFirst() throws Exception {
        UUID category = addCategory(member, "Groceries", false);
        for (String day : new String[] {"2026-11-30", "2026-12-01", "2026-12-31", "2026-12-20", "2027-01-01"}) {
            insert(member, category, day, "1");
        }
        insert(member, category, "2026-12-20", "2");

        between(token, "2026-12-01", "2026-12-31")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].date", contains("2026-12-31", "2026-12-20", "2026-12-20", "2026-12-01")))
                // On the same day, the last one entered comes first.
                .andExpect(jsonPath("$[1].amount").value("2.00"))
                .andExpect(jsonPath("$[1].category.name").value("Groceries"));
    }

    @Test
    void filtersByAnyOfTheCategoriesAndAnyOfTheMembers() throws Exception {
        TestUser sam = addToHouseholdOf(member);
        TestUser kim = addToHouseholdOf(member);
        UUID groceries = addCategory(member, "Groceries", false);
        UUID hobbies = addCategory(member, "Hobbies", true);
        UUID pets = addCategory(member, "Pets", false);
        insert(member, groceries, "2026-12-01", "1");
        insert(sam, groceries, "2026-12-02", "2");
        insert(member, hobbies, "2026-12-03", "3");
        insert(kim, pets, "2026-12-04", "4");
        insert(sam, null, "2026-12-05", "5");
        insert(member, null, "2026-12-06", "6");
        testUsers.deactivate(kim);

        expectAmounts("", "6.00", "5.00", "4.00", "3.00", "2.00", "1.00");
        expectAmounts("&categoryId=" + groceries, "2.00", "1.00");
        expectAmounts("&categoryId=" + groceries + "&categoryId=" + hobbies, "3.00", "2.00", "1.00");
        expectAmounts("&withoutCategory=true", "6.00", "5.00");
        expectAmounts("&withoutCategory=true&categoryId=" + pets, "6.00", "5.00", "4.00");
        expectAmounts("&memberId=" + sam.id() + "&memberId=" + kim.id(), "5.00", "4.00", "2.00");
        expectAmounts("&categoryId=" + groceries + "&memberId=" + sam.id(), "2.00");
        // The member also counts for the entries without a category.
        expectAmounts("&withoutCategory=true&categoryId=" + groceries + "&memberId=" + sam.id(), "5.00", "2.00");
        expectAmounts("&limit=2", "6.00", "5.00");
        expectAmounts("&limit=1&categoryId=" + groceries, "2.00");
    }

    /** The amounts of December 2026, in the order of the list. */
    private void expectAmounts(String filters, String... amounts) throws Exception {
        filtered(token, filters)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].amount", contains(amounts)));
    }

    @ParameterizedTest
    @CsvSource({
            "from=2026-12-01, 400",
            "to=2026-12-31, 400",
            "from=2026-12-02&to=2026-12-01, 400",
            "from=2000-01-01&to=2099-12-31, 200",
            "from=1999-12-31&to=2026-12-01, 400",
            "from=2026-12-01&to=2100-01-01, 400",
            "from=2026-12-01&to=2026-12-31&limit=0, 400",
            "from=2026-12-01&to=2026-12-31&categoryId=, 400",
            "from=2026-12-01&to=2026-12-31&memberId=, 400",
            "from=2026-12-01&to=2026-12-31&limit=, 400",
    })
    void refusesInvalidRangesLimitsAndFilters(String query, int expected) throws Exception {
        ResultActions answer = mockMvc.perform(get(entriesOf(token) + "?" + query).header(TOKEN, token))
                .andExpect(status().is(expected));
        if (expected == 400) {
            answer.andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
        }
    }

    @Test
    void addsUpTheEntriesOfARange() throws Exception {
        TestUser sam = addToHouseholdOf(member);
        UUID groceries = addCategory(member, "Groceries", false);
        UUID eatingOut = addCategory(member, "Eating out", true);
        insert(member, groceries, "2025-11-14", "1000");
        insert(member, groceries, "2025-11-15", "10");
        insert(sam, eatingOut, "2025-12-31", "20.72");
        // 39.53 euros.
        add(token, """
                {"date": "2026-12-20", "amount": "1000", "currency": "CZK", "exchangeRate": "25.30",
                 "rateDirection": "FROM_BASE", "categoryId": "%s", "memberId": "%s"}
                """.formatted(eatingOut, sam.id())).andExpect(status().isCreated());
        insert(member, null, "2026-12-20", "5.50");
        insert(member, groceries, "2027-01-10", "24.25");
        insert(member, groceries, "2027-01-11", "1000");
        String range = "from=2025-11-15&to=2027-01-10";

        // The shares are 60.25, 34.25 and 5.5 before rounding.
        summary(token, range + "&interval=YEAR").andExpect(status().isOk()).andExpect(content().json("""
                {"total": "100.00", "count": 5,
                 "byCategory": [
                   {"category": {"id": "%s", "name": "Eating out"}, "amount": "60.25", "share": "60.3"},
                   {"category": {"id": "%s", "name": "Groceries"}, "amount": "34.25", "share": "34.3"},
                   {"amount": "5.50", "share": "5.5"}],
                 "overTime": [
                   {"start": "2025-11-15", "amount": "30.72"},
                   {"start": "2026-01-01", "amount": "45.03"},
                   {"start": "2027-01-01", "amount": "24.25"}]}
                """.formatted(eatingOut, groceries), JsonCompareMode.STRICT));
        summary(token, range + "&interval=MONTH")
                .andExpect(jsonPath("$.total").value("100.00"))
                .andExpect(jsonPath("$.overTime[*].start", contains(
                        "2025-11-15", "2025-12-01", "2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01",
                        "2026-05-01", "2026-06-01", "2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01",
                        "2026-11-01", "2026-12-01", "2027-01-01")))
                .andExpect(jsonPath("$.overTime[*].amount", contains(
                        "10.00", "20.72", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00",
                        "0.00", "0.00", "45.03", "24.25")));
        summary(token, "from=2026-12-19&to=2026-12-21&interval=DAY").andExpect(content().json("""
                {"total": "45.03", "count": 2,
                 "byCategory": [
                   {"category": {"id": "%s", "name": "Eating out"}, "amount": "39.53", "share": "87.8"},
                   {"amount": "5.50", "share": "12.2"}],
                 "overTime": [
                   {"start": "2026-12-19", "amount": "0.00"},
                   {"start": "2026-12-20", "amount": "45.03"},
                   {"start": "2026-12-21", "amount": "0.00"}]}
                """.formatted(eatingOut), JsonCompareMode.STRICT));

        // The shares refer to the filtered total.
        summary(token, range + "&interval=YEAR&withoutCategory=true&categoryId=" + groceries + "&categoryId="
                + eatingOut + "&memberId=" + member.id()).andExpect(content().json("""
                {"total": "39.75", "count": 3,
                 "byCategory": [
                   {"category": {"id": "%s", "name": "Groceries"}, "amount": "34.25", "share": "86.2"},
                   {"amount": "5.50", "share": "13.8"}],
                 "overTime": [
                   {"start": "2025-11-15", "amount": "10.00"},
                   {"start": "2026-01-01", "amount": "5.50"},
                   {"start": "2027-01-01", "amount": "24.25"}]}
                """.formatted(groceries), JsonCompareMode.STRICT));
        summary(token, "from=2026-12-20&to=2026-12-20&interval=DAY&categoryId=" + groceries)
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"total": "0.00", "count": 0, "byCategory": [],
                         "overTime": [{"start": "2026-12-20", "amount": "0.00"}]}
                        """, JsonCompareMode.STRICT));
    }

    @Test
    void addsUpAllYearsByMonthAndCategory() throws Exception {
        String nothing = """
                {"total": "0.00", "years": [], "categories": []}
                """;
        byMonth(token, "").andExpect(status().isOk()).andExpect(content().json(nothing, JsonCompareMode.STRICT));

        TestUser sam = addToHouseholdOf(member);
        UUID groceries = addCategory(member, "Groceries", false);
        UUID travel = addCategory(member, "Travel", true);
        // The first and the last day of a month, and nothing in 2025.
        insert(member, groceries, "2024-02-29", "10.10");
        insert(sam, groceries, "2024-02-01", "0.20");
        insert(member, groceries, "2024-12-31", "5");
        insert(member, groceries, "2026-01-01", "20.05");
        insert(sam, travel, "2026-01-31", "980");
        insert(sam, null, "2027-01-01", "7.50");

        byMonth(token, "").andExpect(status().isOk()).andExpect(content().json("""
                {"total": "1022.85",
                 "years": [
                   {"year": 2024, "amount": "15.30", "months": [
                     {"month": "2024-02", "amount": "10.30"}, {"month": "2024-12", "amount": "5.00"}]},
                   {"year": 2026, "amount": "1000.05", "months": [{"month": "2026-01", "amount": "1000.05"}]},
                   {"year": 2027, "amount": "7.50", "months": [{"month": "2027-01", "amount": "7.50"}]}],
                 "categories": [
                   {"category": {"id": "%s", "name": "Travel"}, "amount": "980.00", "years": [
                     {"year": 2026, "amount": "980.00", "months": [{"month": "2026-01", "amount": "980.00"}]}]},
                   {"category": {"id": "%s", "name": "Groceries"}, "amount": "35.35", "years": [
                     {"year": 2024, "amount": "15.30", "months": [
                       {"month": "2024-02", "amount": "10.30"}, {"month": "2024-12", "amount": "5.00"}]},
                     {"year": 2026, "amount": "20.05", "months": [{"month": "2026-01", "amount": "20.05"}]}]},
                   {"amount": "7.50", "years": [
                     {"year": 2027, "amount": "7.50", "months": [{"month": "2027-01", "amount": "7.50"}]}]}]}
                """.formatted(travel, groceries), JsonCompareMode.STRICT));

        byMonth(token, "?withoutCategory=true&categoryId=" + groceries + "&memberId=" + sam.id())
                .andExpect(content().json("""
                        {"total": "7.70",
                         "years": [
                           {"year": 2024, "amount": "0.20", "months": [{"month": "2024-02", "amount": "0.20"}]},
                           {"year": 2027, "amount": "7.50", "months": [{"month": "2027-01", "amount": "7.50"}]}],
                         "categories": [
                           {"amount": "7.50", "years": [
                             {"year": 2027, "amount": "7.50", "months": [{"month": "2027-01", "amount": "7.50"}]}]},
                           {"category": {"id": "%s", "name": "Groceries"}, "amount": "0.20", "years": [
                             {"year": 2024, "amount": "0.20", "months": [{"month": "2024-02", "amount": "0.20"}]}]}]}
                        """.formatted(groceries), JsonCompareMode.STRICT));
        byMonth(token, "?memberId=" + member.id() + "&categoryId=" + travel)
                .andExpect(content().json(nothing, JsonCompareMode.STRICT));
        byMonth(token, "?categoryId=").andExpect(status().isBadRequest());
    }

    @Test
    void aTotalOfZeroHasSharesOfZero() throws Exception {
        jdbcClient.sql("""
                        UPDATE household SET base_currency = 'JPY'
                        WHERE id = (SELECT household_id FROM household_member WHERE user_id = ?)
                        """)
                .param(member.id()).update();
        // Too little for one yen.
        add(token, """
                {"date": "2026-12-20", "amount": "0.01", "currency": "USD", "exchangeRate": "1",
                 "rateDirection": "TO_BASE", "memberId": "%s", "note": "Parcel"}
                """.formatted(member.id())).andExpect(status().isCreated());

        summary(token, "from=2026-12-20&to=2026-12-20&interval=MONTH")
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"total": "0", "count": 1, "byCategory": [{"amount": "0", "share": "0.0"}],
                         "overTime": [{"start": "2026-12-20", "amount": "0"}]}
                        """, JsonCompareMode.STRICT));
    }

    /** The range and the filters are read as for the list. */
    @ParameterizedTest
    @CsvSource({
            "from=2026-12-01&to=2026-12-31",
            "from=2026-12-01&to=2026-12-31&interval=DAY&categoryId=",
    })
    void refusesInvalidSummaries(String query) throws Exception {
        summary(token, query)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void eachHouseholdSeesAndUsesOnlyItsOwn() throws Exception {
        TestUser other = testUsers.addMember(false);
        String otherToken = tokenOf(other);
        UUID category = addCategory(member, "Pets", false);
        UUID otherCategory = addCategory(other, "Pets", false);
        UUID otherIncome = addCategory(other, "INCOME", "Salary", false);
        add(token, inEuros("2026-12-20", category, member.id())).andExpect(status().isCreated());

        recent(otherToken).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        // The same answers, so that nobody learns whether an ID exists in another household.
        for (UUID foreignOrUnknown : new UUID[] {otherCategory, otherIncome, UUID.randomUUID()}) {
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
            own.andExpect(jsonPath("$[*].member.userId", contains(member.id().toString())));
        }
        for (ResultActions own : List.of(recent(otherToken), between(otherToken, "2026-12-01", "2026-12-31"))) {
            own.andExpect(jsonPath("$[*].member.userId", contains(other.id().toString())));
        }
        for (String nothing : List.of(
                "&categoryId=" + otherCategory, "&categoryId=" + UUID.randomUUID(),
                "&memberId=" + other.id(), "&memberId=" + UUID.randomUUID())) {
            filtered(token, nothing).andExpect(status().isOk()).andExpect(content().json("[]", JsonCompareMode.STRICT));
            summary(token, "from=2026-12-01&to=2026-12-31&interval=YEAR" + nothing)
                    .andExpect(status().isOk())
                    .andExpect(content().json("""
                            {"total": "0.00", "count": 0, "byCategory": [],
                             "overTime": [{"start": "2026-12-01", "amount": "0.00"}]}
                            """, JsonCompareMode.STRICT));
            byMonth(token, "?" + nothing.substring(1))
                    .andExpect(status().isOk())
                    .andExpect(content().json("""
                            {"total": "0.00", "years": [], "categories": []}
                            """, JsonCompareMode.STRICT));
        }
        // An ID of another household adds nothing to the own ones.
        String ownAndForeign = "&withoutCategory=true&categoryId=" + category + "&categoryId=" + otherCategory
                + "&memberId=" + member.id() + "&memberId=" + other.id();
        filtered(token, ownAndForeign).andExpect(jsonPath("$[*].member.userId", contains(member.id().toString())));

        String december = "from=2026-12-01&to=2026-12-31&interval=YEAR";
        for (String own : List.of("", ownAndForeign)) {
            summary(token, december + own)
                    .andExpect(jsonPath("$.count").value(1))
                    .andExpect(jsonPath("$.byCategory[*].category.id", contains(category.toString())));
            byMonth(token, own.isEmpty() ? "" : "?" + own.substring(1))
                    .andExpect(jsonPath("$.total").value("43.10"))
                    .andExpect(jsonPath("$.categories[*].category.id", contains(category.toString())));
        }
        summary(otherToken, december)
                .andExpect(jsonPath("$.count").value(1))
                .andExpect(jsonPath("$.byCategory[*].category.id", contains(otherCategory.toString())));
        byMonth(otherToken, "")
                .andExpect(jsonPath("$.total").value("43.10"))
                .andExpect(jsonPath("$.categories[*].category.id", contains(otherCategory.toString())));
    }

    @Test
    void changingReplacesEverythingInThatEntryOnly() throws Exception {
        TestUser other = addToHouseholdOf(member);
        UUID category = addCategory(member, "Eating out", false);
        String dinner = """
                {"date": "2026-12-20", "amount": "1000", "currency": "CZK", "exchangeRate": "%s",
                 "rateDirection": "FROM_BASE", "categoryId": %s, "memberId": "%s", "note": %s}
                """;
        String untouched = added(token, dinner.formatted("25.30", null, member.id(), "\"Pizza\""));
        String id = JsonPath.read(added(token, dinner.formatted("25.30", null, member.id(), "\"Pizza\"")), "$.id");

        // Only the note, by another member than the one who added the entry.
        String changed = """
                {"id": "%s", "date": "2026-12-20", "amount": "1000.00", "currency": "CZK",
                 "exchangeRate": "25.3", "rateDirection": "FROM_BASE", "baseAmount": "39.53", "category": null,
                 "member": {"userId": "%s", "displayName": "Alex"}, "note": "Pasta"}
                """.formatted(id, member.id());
        change(tokenOf(other), id, dinner.formatted("25.3", null, member.id(), "\"Pasta\""))
                .andExpect(status().isOk())
                .andExpect(content().json(changed, JsonCompareMode.STRICT));
        one(token, id).andExpect(status().isOk()).andExpect(content().json(changed, JsonCompareMode.STRICT));

        change(token, id, """
                {"date": "2026-11-30", "amount": "50", "currency": "USD", "exchangeRate": "0.92",
                 "rateDirection": "TO_BASE", "categoryId": "%s", "memberId": "%s"}
                """.formatted(category, other.id())).andExpect(status().isOk());
        one(token, id).andExpect(content().json("""
                {"id": "%s", "date": "2026-11-30", "amount": "50.00", "currency": "USD",
                 "exchangeRate": "0.92", "rateDirection": "TO_BASE", "baseAmount": "46.00",
                 "category": {"id": "%s", "name": "Eating out"},
                 "member": {"userId": "%s", "displayName": "Alex"}, "note": null}
                """.formatted(id, category, other.id()), JsonCompareMode.STRICT));

        change(token, id, dinner.formatted("0", null, member.id(), "\"Pizza\"")).andExpect(status().isBadRequest());
        one(token, id).andExpect(jsonPath("$.amount").value("50.00"));
        one(token, JsonPath.read(untouched, "$.id"))
                .andExpect(content().json(untouched, JsonCompareMode.STRICT));
    }

    @Test
    void anEntryKeepsACurrencyThatLeftTheListOrLostDecimals() throws Exception {
        String inMarks = """
                {"date": "2026-12-20", "amount": "%s", "currency": "%s", "exchangeRate": "0.51",
                 "rateDirection": "TO_BASE", "memberId": "%s", "note": "Parcel"}
                """;
        String id = JsonPath.read(added(token, inMarks.formatted("10", "USD", member.id())), "$.id");
        jdbcClient.sql("UPDATE entry SET currency = 'DEM' WHERE id = ?").param(UUID.fromString(id)).update();

        change(token, id, inMarks.formatted("20", "DEM", member.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currency").value("DEM"))
                .andExpect(jsonPath("$.baseAmount").value("10.20"));
        change(token, id, inMarks.formatted("20", "FRF", member.id())).andExpect(status().isBadRequest());

        // Yen have none today.
        jdbcClient.sql("UPDATE entry SET currency = 'JPY', amount = 5.25 WHERE id = ?")
                .param(UUID.fromString(id)).update();
        change(token, id, inMarks.formatted("5.25", "JPY", member.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amount").value("5.25"));
        change(token, id, inMarks.formatted("5.255", "JPY", member.id())).andExpect(status().isBadRequest());
    }

    @Test
    void deletesOnlyThatEntry() throws Exception {
        UUID category = addCategory(member, "Groceries", false);
        String kept = added(token, inEuros("2026-12-20", category, member.id()));
        String id = JsonPath.read(added(token, inEuros("2026-12-20", category, member.id())), "$.id");

        delete(token, id).andExpect(status().isNoContent());

        recent(token).andExpect(content().json("[" + kept + "]", JsonCompareMode.STRICT));
        one(token, id).andExpect(status().isNotFound());
        delete(token, id).andExpect(status().isNotFound());
    }

    @Test
    void nobodyReachesAnEntryOfAnotherHousehold() throws Exception {
        TestUser other = testUsers.addMember(false);
        String otherToken = tokenOf(other);
        UUID category = addCategory(member, "Pets", false);
        UUID otherCategory = addCategory(other, "Pets", false);
        String entry = added(token, inEuros("2026-12-20", category, member.id()));
        String id = JsonPath.read(entry, "$.id");

        // The same answers, so that nobody learns whether an ID exists in another household.
        for (String foreignOrUnknown : new String[] {id, UUID.randomUUID().toString()}) {
            for (ResultActions answer : List.of(
                    one(otherToken, foreignOrUnknown),
                    change(otherToken, foreignOrUnknown, inEuros("2026-12-01", otherCategory, other.id())),
                    delete(otherToken, foreignOrUnknown))) {
                answer.andExpect(status().isNotFound())
                        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                        .andExpect(jsonPath("$.detail").value("Your household has no such spending."));
            }
        }
        change(token, id, inEuros("2026-12-01", otherCategory, member.id()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Your household has no such category."));
        change(token, id, inEuros("2026-12-01", category, other.id()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Your household has no such member."));

        one(token, id).andExpect(content().json(entry, JsonCompareMode.STRICT));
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
                {"date": "%s", "amount": "5", "currency": "EUR", "memberId": "%s", "note": "Parcel"}
                """.formatted(today, member.id())).andExpect(status().isCreated());
        addForeign(otherToken, other, today, "CZK", "24", "FROM_BASE");
        addForeign(otherToken, other, today, "PLN", "4.2", "FROM_BASE");

        rates(token).andExpect(status().isOk()).andExpect(content().json("""
                [{"currency": "CZK", "rate": "25.3", "direction": "FROM_BASE", "date": "%s"},
                 {"currency": "USD", "rate": "0.92", "direction": "TO_BASE", "date": "%s"}]
                """.formatted(today, twoYearsAgo.plusDays(1)), JsonCompareMode.STRICT));
        rates(otherToken).andExpect(status().isOk()).andExpect(content().json("""
                [{"currency": "CZK", "rate": "24", "direction": "FROM_BASE", "date": "%1$s"},
                 {"currency": "PLN", "rate": "4.2", "direction": "FROM_BASE", "date": "%1$s"}]
                """.formatted(today), JsonCompareMode.STRICT));
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void notesStayOutOfTheLog(CapturedOutput output) throws Exception {
        String secret = "Surprise" + UUID.randomUUID().toString().replace("-", "");
        String body = """
                {"date": "2026-12-20", "amount": "%s", "currency": "EUR", "memberId": "%s", "note": %s}
                """;

        add(token, body.formatted("5", member.id(), "\"" + secret + "\"")).andExpect(status().isCreated());
        add(token, body.formatted("0", member.id(), "\"" + secret + "\"")).andExpect(status().isBadRequest());
        // Jackson's message about this contains the note.
        add(token, body.formatted("5", member.id(), secret)).andExpect(status().isBadRequest());
        // An unexpected error of the database would be logged with its message.
        Exception exception = assertThrows(DataIntegrityViolationException.class, () -> jdbcClient.sql("""
                        INSERT INTO entry (household_id, type, member_id, entry_date, amount, currency, exchange_rate,
                                           rate_direction, base_amount, note)
                        SELECT household_id, 'SPENDING', user_id, '2026-12-20', -1, 'EUR', 1, 'TO_BASE', 1, ?
                        FROM household_member WHERE user_id = ?
                        """)
                .params(secret, member.id()).update());

        assertFalse(exception.getMessage().contains(secret), "The database error contains the note.");
        assertFalse(output.getAll().contains(secret), "The log contains the note.");
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void totalsStayOutOfTheDebugLog(CapturedOutput output) throws Exception {
        String secret = "Surprise" + UUID.randomUUID();
        insert(member, addCategory(member, secret, false), "2026-12-20", "98765.43");
        LoggingSystem logging = LoggingSystem.get(getClass().getClassLoader());

        logging.setLogLevel("org.springframework.web", LogLevel.DEBUG);
        try {
            summary(token, "from=2026-12-20&to=2026-12-20&interval=DAY")
                    .andExpect(jsonPath("$.total").value("98765.43"));
            byMonth(token, "").andExpect(jsonPath("$.total").value("98765.43"));
        } finally {
            logging.setLogLevel("org.springframework.web", null);
        }

        for (String response : List.of("SummaryResponse[]", "ByMonthResponse[]")) {
            assertTrue(output.getAll().contains(response), response + " wasn't logged at all.");
        }
        assertFalse(output.getAll().contains(secret), "The log contains the category.");
        assertFalse(output.getAll().contains("98765.43"), "The log contains the amount.");
    }

    private static String inEuros(String date, UUID categoryId, UUID memberId) {
        return """
                {"date": "%s", "amount": "43.10", "currency": "EUR", "categoryId": "%s", "memberId": "%s"}
                """.formatted(date, categoryId, memberId);
    }

    private void addForeign(
            String token, TestUser payer, LocalDate date, String currency, String rate, String direction) throws Exception {
        add(token, """
                {"date": "%s", "amount": "100", "currency": "%s", "exchangeRate": "%s", "rateDirection": "%s",
                 "memberId": "%s", "note": "Pizza"}
                """.formatted(date, currency, rate, direction, payer.id())).andExpect(status().isCreated());
    }

    private ResultActions rates(String token) throws Exception {
        return mockMvc.perform(get(TestUsers.householdPath(mockMvc, token) + "/exchange-rates").header(TOKEN, token));
    }

    private ResultActions add(String token, String entry) throws Exception {
        return mockMvc.perform(post(entriesOf(token))
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(entry));
    }

    /** Adds an entry and returns the answer. */
    private String added(String token, String entry) throws Exception {
        return add(token, entry).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    }

    private ResultActions one(String token, String id) throws Exception {
        return mockMvc.perform(get(entriesOf(token) + "/" + id).header(TOKEN, token));
    }

    private ResultActions change(String token, String id, String entry) throws Exception {
        return mockMvc.perform(put(entriesOf(token) + "/" + id)
                .header(TOKEN, token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(entry));
    }

    private ResultActions delete(String token, String id) throws Exception {
        return mockMvc.perform(MockMvcRequestBuilders.delete(entriesOf(token) + "/" + id).header(TOKEN, token));
    }

    private ResultActions recent(String token) throws Exception {
        return mockMvc.perform(get(entriesOf(token) + "/recent").header(TOKEN, token));
    }

    private ResultActions between(String token, String from, String to) throws Exception {
        return mockMvc.perform(get(entriesOf(token)).param("from", from).param("to", to).header(TOKEN, token));
    }

    /** The entries of December 2026 that match the filters, such as "&limit=1". */
    private ResultActions filtered(String token, String filters) throws Exception {
        return mockMvc.perform(get(entriesOf(token) + "?from=2026-12-01&to=2026-12-31" + filters)
                .header(TOKEN, token));
    }

    private ResultActions summary(String token, String query) throws Exception {
        return mockMvc.perform(get(entriesOf(token) + "/summary?" + query).header(TOKEN, token));
    }

    /** The filters start with a question mark, unless there are none. */
    private ResultActions byMonth(String token, String filters) throws Exception {
        return mockMvc.perform(get(entriesOf(token) + "/by-month" + filters).header(TOKEN, token));
    }

    /** Past the API, which refuses dates after tomorrow. Without a category, it gets a note. */
    private void insert(TestUser payer, @Nullable UUID category, String date, String amount) {
        jdbcClient.sql("""
                        INSERT INTO entry (household_id, type, member_id, category_id, entry_date, amount, currency,
                                           exchange_rate, rate_direction, base_amount, note)
                        SELECT household_id, 'SPENDING', user_id, :category::uuid, :date::date, :amount::numeric, 'EUR',
                               1, 'TO_BASE', :amount::numeric, CASE WHEN :category::uuid IS NULL THEN 'Parcel' END
                        FROM household_member WHERE user_id = :payer
                        """)
                .param("category", category)
                .param("date", date)
                .param("amount", amount)
                .param("payer", payer.id())
                .update();
    }

    /** Another member of the same household, also called Alex. */
    private TestUser addToHouseholdOf(TestUser user) {
        TestUser added = testUsers.add(false);
        jdbcClient.sql("""
                        INSERT INTO household_member (household_id, user_id, role)
                        SELECT household_id, ?, 'MEMBER' FROM household_member WHERE user_id = ?
                        """)
                .params(added.id(), user.id()).update();
        return added;
    }

    /** Adds a category to the household of the user. */
    private UUID addCategory(TestUser user, String name, boolean archived) {
        return addCategory(user, "SPENDING", name, archived);
    }

    private UUID addCategory(TestUser user, String kind, String name, boolean archived) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, kind, name, archived)
                        SELECT household_id, ?, ?, ? FROM household_member WHERE user_id = ?
                        RETURNING id
                        """)
                .params(kind, name, archived, user.id())
                .query(UUID.class).single();
    }

    private String entriesOf(String token) throws Exception {
        return TestUsers.householdPath(mockMvc, token) + "/entries";
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
    }
}
