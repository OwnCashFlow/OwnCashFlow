package io.github.owncashflow.entry;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import javax.xml.parsers.DocumentBuilderFactory;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestUsers.class)
class EntryExportTest {

    private static final String TOKEN = "X-Auth-Token";
    private static final int DATE = 0;
    private static final int NOTE = 10;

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
    void writesEveryColumnWithItsTypeAndAllDigits() throws Exception {
        UUID category = addCategory(member, "Їжа & <кафе>");
        insert(member, "SPENDING", category, "2026-12-19", "410", "UAH", "48.8", "FROM_BASE", "8.4", null);
        insert(member, "REFUND", null, "2026-12-20", "999999999999.99", "EUR", "1", "TO_BASE", "999999999999.99",
                "=1+1");
        insert(member, "INCOME", null, "2026-12-21", "1500", "JPY", "123456789012.123456789012", "TO_BASE",
                "0.1", "Здоров’я, ґанок 🎁");
        insert(member, "SPENDING", null, "2000-01-01", "1.234", "KWD", "0.000000000001", "TO_BASE", "0",
                "Old _x0041_ _x1_");

        Sheet sheet = export("");

        assertEquals("Entries", sheet.name());
        assertEquals("A1:K5", sheet.area());
        assertEquals(List.of(
                List.of("s:date", "s:type", "s:category", "s:amount", "s:currency", "s:exchange_rate",
                        "s:rate_direction", "s:base_amount", "s:base_currency", "s:member", "s:note"),
                List.of(date("2026-12-21"), "s:INCOME", "", "n:1500[0]", "s:JPY", "n:123456789012.123456789012",
                        "s:TO_BASE", "n:0.10[0.00]", "s:EUR", "s:Alex", "s:Здоров’я, ґанок 🎁"),
                List.of(date("2026-12-20"), "s:REFUND", "", "n:999999999999.99[0.00]", "s:EUR", "n:1",
                        "s:TO_BASE", "n:999999999999.99[0.00]", "s:EUR", "s:Alex", "s:=1+1"),
                List.of(date("2026-12-19"), "s:SPENDING", "s:Їжа & <кафе>", "n:410.00[0.00]", "s:UAH", "n:48.8",
                        "s:FROM_BASE", "n:8.40[0.00]", "s:EUR", "s:Alex", ""),
                List.of(date("2000-01-01"), "s:SPENDING", "", "n:1.234[0.000]", "s:KWD", "n:1E-12",
                        "s:TO_BASE", "n:0.00[0.00]", "s:EUR", "s:Alex", "s:Old _x005F_x0041_ _x1_")),
                sheet.rows());
    }

    @Test
    void hasMoreEntriesThanAPageOfTheList() throws Exception {
        LocalDate first = LocalDate.of(2025, 1, 1);
        for (int day = 0; day < 250; day++) {
            insert(member, first.plusDays(day).toString(), "Entry " + day);
        }

        List<List<String>> rows = export("").rows();

        assertEquals(251, rows.size());
        for (int day = 0; day < 250; day++) {
            List<String> row = rows.get(250 - day);
            assertEquals(date(first.plusDays(day).toString()), row.get(DATE));
            assertEquals("s:Entry " + day, row.get(NOTE));
        }
    }

    /** EntryEndpointTest proves what the list finds. */
    @Test
    void hasTheSameEntriesAsTheListWithEachFilter() throws Exception {
        TestUser sam = testUsers.addToHouseholdOf(member);
        UUID pets = addCategory(member, "Pets");
        insert(member, "SPENDING", pets, "2026-11-30", "1", "EUR", "1", "TO_BASE", "1", "Food");
        insert(sam, "SPENDING", pets, "2026-12-01", "1", "EUR", "1", "TO_BASE", "1", "Toy");
        insert(sam, "INCOME", null, "2026-12-02", "1", "EUR", "1", "TO_BASE", "1", "Sold a toy");
        insert(member, "2026-12-03", "Parcel");

        expectAsInList("?from=2026-12-01&to=2026-12-02", "Sold a toy", "Toy");
        expectAsInList("?kind=INCOME", "Sold a toy");
        expectAsInList("?categoryId=" + pets, "Toy", "Food");
        expectAsInList("?withoutCategory=true", "Parcel", "Sold a toy");
        expectAsInList("?memberId=" + sam.id(), "Sold a toy", "Toy");
        expectAsInList("?note=TOY&categoryId=" + pets, "Toy");
    }

    private void expectAsInList(String query, String... notes) throws Exception {
        String list = request(token, query).andReturn().getResponse().getContentAsString();
        assertEquals(List.of(notes), JsonPath.<List<String>>read(list, "$[*].note"), query);
        assertEquals(List.of(notes), notesOf(export(query)), query);
    }

    @ParameterizedTest
    @ValueSource(strings = {"?from=2026-12-01", "?memberId=", "?kind=REFUND"})
    void refusesInvalidFilters(String query) throws Exception {
        request(token, "/export" + query)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
    }

    /** EndpointAccessTest proves that the address of another household answers 404. */
    @Test
    void hasNothingOfAnotherHousehold() throws Exception {
        TestUser other = testUsers.addMember(false);
        UUID otherCategory = addCategory(other, "Pets");
        insert(other, "SPENDING", otherCategory, "2026-12-20", "1", "EUR", "1", "TO_BASE", "1", "Theirs");
        insert(member, "2026-12-20", "Ours");

        assertEquals(List.of("Ours"), notesOf(export("")));
        for (String query : List.of("?categoryId=" + otherCategory, "?memberId=" + other.id(), "?note=Theirs")) {
            assertEquals(List.of(), notesOf(export(query)), query);
        }
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void theContentStaysOutOfTheDebugLog(CapturedOutput output) throws Exception {
        String secret = "Surprise" + UUID.randomUUID();
        insert(member, "SPENDING", null, "2026-12-20", "98765.43", "EUR", "1", "TO_BASE", "98765.43", secret);
        LoggingSystem logging = LoggingSystem.get(getClass().getClassLoader());

        logging.setLogLevel("org.springframework.web", LogLevel.DEBUG);
        try {
            assertEquals(List.of(secret), notesOf(export("")));
        } finally {
            logging.setLogLevel("org.springframework.web", null);
        }

        assertTrue(output.getAll().contains("Byte array resource"), "The response wasn't logged at all.");
        assertFalse(output.getAll().contains(secret), "The log contains the note.");
        assertFalse(output.getAll().contains("98765.43"), "The log contains the amount.");
    }

    /** The query starts with a question mark, unless there is none. */
    private Sheet export(String query) throws Exception {
        return Sheet.read(request(token, "/export" + query)
                .andExpect(status().isOk())
                .andExpect(content().contentType(EntryWorkbook.MEDIA_TYPE))
                .andReturn().getResponse().getContentAsByteArray());
    }

    /** The path starts after "/entries". */
    private ResultActions request(String token, String path) throws Exception {
        return mockMvc.perform(get(TestUsers.householdPath(mockMvc, token) + "/entries" + path).header(TOKEN, token));
    }

    /** Without the names of the columns. */
    private static List<String> notesOf(Sheet sheet) {
        return sheet.rows().stream().skip(1).map(row -> row.get(NOTE).substring("s:".length())).toList();
    }

    /** Spreadsheets store a date as the number of days since 30 December 1899, and its format makes it a date. */
    private static String date(String date) {
        long days = ChronoUnit.DAYS.between(LocalDate.of(1899, 12, 30), LocalDate.parse(date));
        return "n:" + days + ".0[yyyy-mm-dd]";
    }

    private void insert(TestUser payer, String date, String note) {
        insert(payer, "SPENDING", null, date, "1", "EUR", "1", "TO_BASE", "1", note);
    }

    private void insert(
            TestUser payer, String type, @Nullable UUID category, String date, String amount, String currency,
            String rate, String direction, String baseAmount, @Nullable String note) {
        jdbcClient.sql("""
                        INSERT INTO entry (household_id, type, member_id, category_id, entry_date, amount, currency,
                                           exchange_rate, rate_direction, base_amount, note)
                        SELECT household_id, ?, user_id, ?::uuid, ?::date, ?::numeric, ?, ?::numeric, ?, ?::numeric, ?
                        FROM household_member WHERE user_id = ?
                        """)
                .params(type, category, date, amount, currency, rate, direction, baseAmount, note, payer.id())
                .update();
    }

    private UUID addCategory(TestUser user, String name) {
        return jdbcClient.sql("""
                        INSERT INTO category (household_id, kind, name)
                        SELECT household_id, 'SPENDING', ? FROM household_member WHERE user_id = ?
                        RETURNING id
                        """)
                .params(name, user.id())
                .query(UUID.class).single();
    }

    private String tokenOf(TestUser user) throws Exception {
        return mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andReturn().getResponse().getHeader(TOKEN);
    }

    /**
     * The raw content of the file, to see exactly what is in it. A text is like "s:Pizza", a number like
     * "n:1.50[0.00]" with its format, if it has one, and an empty cell is "".
     */
    private record Sheet(String name, String area, List<List<String>> rows) {

        static Sheet read(byte[] file) throws Exception {
            Map<String, Document> parts = parts(file);
            NodeList texts = parts.get("xl/sharedStrings.xml").getElementsByTagName("si");
            Document styles = parts.get("xl/styles.xml");
            Map<String, String> formats = new HashMap<>();
            for (Element format : elements(styles.getElementsByTagName("numFmt"))) {
                formats.put(format.getAttribute("numFmtId"), format.getAttribute("formatCode"));
            }
            List<Element> cellStyles = elements(
                    ((Element) styles.getElementsByTagName("cellXfs").item(0)).getElementsByTagName("xf"));

            List<List<String>> rows = new ArrayList<>();
            for (Element row : elements(parts.get("xl/worksheets/sheet1.xml").getElementsByTagName("row"))) {
                List<String> cells = new ArrayList<>(List.of("", "", "", "", "", "", "", "", "", "", ""));
                for (Element cell : elements(row.getElementsByTagName("c"))) {
                    String value = cell.getTextContent();
                    String style = cell.getAttribute("s");
                    String format = style.isEmpty() ? null
                            : formats.get(cellStyles.get(Integer.parseInt(style)).getAttribute("numFmtId"));
                    // No column is beyond Z.
                    cells.set(cell.getAttribute("r").charAt(0) - 'A', switch (cell.getAttribute("t")) {
                        case "s" -> "s:" + texts.item(Integer.parseInt(value)).getTextContent();
                        case "n" -> "n:" + value + (format == null ? "" : "[" + format + "]");
                        default -> "unexpected: " + value;
                    });
                }
                rows.add(cells);
            }
            Element sheet = (Element) parts.get("xl/workbook.xml").getElementsByTagName("sheet").item(0);
            Element area = (Element) parts.get("xl/worksheets/sheet1.xml").getElementsByTagName("dimension").item(0);
            return new Sheet(sheet.getAttribute("name"), area.getAttribute("ref"), rows);
        }

        /** From a file, as spreadsheets read it. Java can't read the ZIP format of the library from a stream. */
        private static Map<String, Document> parts(byte[] file) throws Exception {
            Map<String, Document> parts = new HashMap<>();
            Path path = Files.createTempFile("export", ".xlsx");
            try {
                Files.write(path, file);
                try (ZipFile zip = new ZipFile(path.toFile())) {
                    for (ZipEntry part : Collections.list(zip.entries())) {
                        parts.put(part.getName(), DocumentBuilderFactory.newInstance().newDocumentBuilder()
                                .parse(zip.getInputStream(part)));
                    }
                }
            } finally {
                Files.delete(path);
            }
            return parts;
        }

        private static List<Element> elements(NodeList nodes) {
            List<Element> elements = new ArrayList<>();
            for (int i = 0; i < nodes.getLength(); i++) {
                elements.add((Element) nodes.item(i));
            }
            return elements;
        }
    }
}
