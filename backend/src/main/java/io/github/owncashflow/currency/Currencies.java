package io.github.owncashflow.currency;

import java.util.Arrays;
import java.util.Currency;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/** The currencies that people can choose from. */
public final class Currencies {

    /** Asks for the currency of every country, because Java's list of all currencies includes former ones and metals. */
    private static final List<String> CODES = Arrays.stream(Locale.getISOCountries())
            .map(country -> Currency.getInstance(Locale.of("", country)))
            // Antarctica has none.
            .filter(Objects::nonNull)
            .map(Currency::getCurrencyCode)
            .distinct()
            .sorted()
            .toList();

    private Currencies() {
    }

    /** ISO 4217 codes such as EUR, in alphabetical order. */
    public static List<String> codes() {
        return CODES;
    }

    /** How many digits an amount has after the decimal point: 2 for EUR, none for JPY. Also knows former currencies. */
    public static int decimals(String code) {
        return Currency.getInstance(code).getDefaultFractionDigits();
    }
}
