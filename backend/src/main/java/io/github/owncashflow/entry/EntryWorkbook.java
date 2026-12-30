package io.github.owncashflow.entry;

import io.github.owncashflow.currency.Currencies;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.util.List;
import org.dhatim.fastexcel.Workbook;
import org.dhatim.fastexcel.Worksheet;

/**
 * Writes entries into an Excel file with one sheet. The names and the order of the columns, and the types, are the
 * same in every language, because people may have built something on them. New columns go at the end.
 */
final class EntryWorkbook {

    static final String MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private static final List<String> COLUMNS = List.of(
            "date", "type", "category", "amount", "currency", "exchange_rate", "rate_direction", "base_amount",
            "base_currency", "member", "note");

    private EntryWorkbook() {
    }

    /** One row for each entry, in the given order, below the names of the columns. */
    static byte[] of(List<Entry> entries, String baseCurrency) {
        ByteArrayOutputStream file = new ByteArrayOutputStream();
        try (Workbook workbook = new Workbook(file, "OwnCashFlow", null)) {
            Worksheet sheet = workbook.newWorksheet("Entries");
            // Some programs read only this area, and the library doesn't set it.
            sheet.setDimension(0, 0, entries.size(), COLUMNS.size() - 1);
            // The library would make them too narrow for dates, and wider than Excel allows for long notes.
            sheet.width(COLUMNS.indexOf("date"), 12);
            sheet.width(COLUMNS.indexOf("note"), 50);
            sheet.freezePane(0, 1);
            for (int column = 0; column < COLUMNS.size(); column++) {
                sheet.value(0, column, COLUMNS.get(column));
            }
            int row = 1;
            for (Entry entry : entries) {
                write(sheet, row++, entry, baseCurrency);
            }
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
        return file.toByteArray();
    }

    /** A cell for a text is marked as such, so that a spreadsheet doesn't run a note like "=1+1" as a formula. */
    private static void write(Worksheet sheet, int row, Entry entry, String baseCurrency) {
        sheet.value(row, 0, entry.date());
        sheet.style(row, 0).format("yyyy-mm-dd").set();
        sheet.value(row, 1, entry.type().name());
        sheet.value(row, 2, entry.category() == null ? null : text(entry.category().name()));
        writeAmount(sheet, row, 3, entry.amount(), entry.currency());
        sheet.value(row, 4, entry.currency());
        sheet.value(row, 5, new BigDecimal(Money.formatRate(entry.exchangeRate())));
        sheet.value(row, 6, entry.rateDirection().name());
        writeAmount(sheet, row, 7, entry.baseAmount(), baseCurrency);
        sheet.value(row, 8, baseCurrency);
        sheet.value(row, 9, text(entry.member().displayName()));
        sheet.value(row, 10, entry.note() == null ? null : text(entry.note()));
    }

    /** In this format, "_x0041_" means the character A. "_x005F_" is the underscore, so the text stays as it is. */
    private static String text(String text) {
        return text.replaceAll("_(?=x[0-9A-Fa-f]{4}_)", "_x005F_");
    }

    /** The library writes the digits of a BigDecimal as they are. The format shows all of its decimals. */
    private static void writeAmount(Worksheet sheet, int row, int column, BigDecimal amount, String currency) {
        BigDecimal value = new BigDecimal(Money.formatAmount(amount, Currencies.decimals(currency)));
        sheet.value(row, column, value);
        sheet.style(row, column).format(value.scale() == 0 ? "0" : "0." + "0".repeat(value.scale())).set();
    }
}
