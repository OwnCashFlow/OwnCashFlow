package io.github.owncashflow.spending;

import io.github.owncashflow.input.InvalidInputException;
import java.math.BigDecimal;
import java.math.RoundingMode;

/** The rules for amounts and exchange rates. They are exact, except for the one rounding in {@link #convert}. */
final class Money {

    /** The same limits as in the table spending. */
    private static final int MAX_INTEGER_DIGITS = 12;
    private static final int MAX_RATE_DECIMALS = 12;
    private static final BigDecimal AMOUNT_LIMIT = BigDecimal.TEN.pow(MAX_INTEGER_DIGITS);

    private Money() {
    }

    /** Refuses more decimals than the currency has, instead of rounding them away. */
    static BigDecimal parseAmount(String text, int decimals) {
        return parsePositive(text, decimals, "The amount must be a number above zero, with at most "
                + MAX_INTEGER_DIGITS + " digits before the decimal point and "
                + (decimals == 0 ? "none" : "at most " + decimals) + " after it.");
    }

    static BigDecimal parseRate(String text) {
        return parsePositive(text, MAX_RATE_DECIMALS, "The exchange rate must be a number above zero, with at most "
                + MAX_INTEGER_DIGITS + " digits before and after the decimal point.");
    }

    /** Only plain digits with a dot: no sign, no exponent, no thousands separators. */
    private static BigDecimal parsePositive(String text, int maxDecimals, String message) {
        String decimals = maxDecimals == 0 ? "" : "(\\.[0-9]{1," + maxDecimals + "})?";
        if (!text.matches("[0-9]{1," + MAX_INTEGER_DIGITS + "}" + decimals)) {
            throw new InvalidInputException(message);
        }
        BigDecimal number = new BigDecimal(text);
        if (number.signum() == 0) {
            throw new InvalidInputException(message);
        }
        return number;
    }

    /**
     * Converts to the base currency and rounds once, half up, to its decimals. Divides by a rate from the base
     * currency, because the inverse rate would have to be rounded too. A tiny amount may become 0.
     */
    static BigDecimal convert(BigDecimal amount, BigDecimal rate, RateDirection direction, int baseDecimals) {
        BigDecimal converted = switch (direction) {
            case TO_BASE -> amount.multiply(rate).setScale(baseDecimals, RoundingMode.HALF_UP);
            case FROM_BASE -> amount.divide(rate, baseDecimals, RoundingMode.HALF_UP);
        };
        if (converted.compareTo(AMOUNT_LIMIT) >= 0) {
            throw new InvalidInputException("The converted amount is too large. Check the amount and the exchange rate.");
        }
        return converted;
    }

    /** With all decimals of the currency, and never fewer than were stored. */
    static String formatAmount(BigDecimal amount, int decimals) {
        BigDecimal shortest = amount.stripTrailingZeros();
        return shortest.setScale(Math.max(shortest.scale(), decimals)).toPlainString();
    }

    /** Without zeros at the end. */
    static String formatRate(BigDecimal rate) {
        return rate.stripTrailingZeros().toPlainString();
    }
}
