package io.github.owncashflow.spending;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import io.github.owncashflow.input.InvalidInputException;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class MoneyTest {

    /**
     * The number of decimals of the result is that of the base currency. The preview in the frontend has to give
     * the same results, so money.test.ts has the same cases.
     */
    @ParameterizedTest(name = "{0} at {1} {2} = {3}")
    @CsvSource({
            // The examples of the design.
            "100,          0.92,           TO_BASE,   92.00",
            "1000,         25.30,          FROM_BASE, 39.53",
            // Exactly between two values: up, also where rounding to the even digit would go down.
            "0.50,         0.01,           TO_BASE,   0.01",
            "2.50,         0.01,           TO_BASE,   0.03",
            "1,            8,              FROM_BASE, 0.13",
            "0.01,         2,              FROM_BASE, 0.01",
            "1,            0.5,            TO_BASE,   1",
            "5,            2,              FROM_BASE, 3",
            "1.000,        0.0625,         TO_BASE,   0.063",
            "1,            16,             FROM_BASE, 0.063",
            // Just below the middle: rounding twice would go up.
            "1,            0.004999999999, TO_BASE,   0.00",
            "1,            1.499999999999, TO_BASE,   1",
            "0.125,        0.99999,        TO_BASE,   0.125",
            // The rounded inverse of 3 would be 30 cents off.
            "900000000000, 3,              FROM_BASE, 300000000000.00",
            // Too small to count, and the largest that fits.
            "0.01,         0.1,            TO_BASE,   0.00",
            "999999999999, 1,              TO_BASE,   999999999999",
    })
    void convertsAndRoundsOnceHalfUp(BigDecimal amount, BigDecimal rate, RateDirection direction, BigDecimal expected) {
        assertEquals(expected, Money.convert(amount, rate, direction, expected.scale()));
    }

    @Test
    void refusesAConvertedAmountThatIsTooLarge() {
        BigDecimal largest = new BigDecimal("999999999999.99");

        assertThrows(InvalidInputException.class,
                () -> Money.convert(largest, BigDecimal.TEN, RateDirection.TO_BASE, 2));
        // Fits before rounding, but not after it.
        assertThrows(InvalidInputException.class,
                () -> Money.convert(largest, BigDecimal.ONE, RateDirection.TO_BASE, 0));
    }

    @ParameterizedTest
    @CsvSource({"1, 0", "999999999999, 0", "12.5, 2", "999999999999.99, 2", "0.01, 2", "0.001, 3"})
    void acceptsAmountsWithTheDecimalsOfTheCurrency(String amount, int decimals) {
        assertEquals(new BigDecimal(amount), Money.parseAmount(amount, decimals));
    }

    @ParameterizedTest
    @CsvSource({
            "1.5, 0", "1.0, 0", "1.234, 2", "1.000, 2", "1.2345, 3", "1000000000000, 2",
            "0, 2", "0.00, 2", "-1, 2", "+1, 2", "1e3, 2", "'1,50', 2", "'1,000.00', 2", "1., 2", ".5, 2",
            "'', 2", "' 1', 2", "abc, 2", "NaN, 2", "٣, 2"
    })
    void refusesOtherAmounts(String amount, int decimals) {
        assertThrows(InvalidInputException.class, () -> Money.parseAmount(amount, decimals));
    }

    @Test
    void ratesHaveAtMostTwelveDigitsOnEachSide() {
        assertEquals(new BigDecimal("999999999999.999999999999"), Money.parseRate("999999999999.999999999999"));

        assertThrows(InvalidInputException.class, () -> Money.parseRate("1000000000000"));
        assertThrows(InvalidInputException.class, () -> Money.parseRate("0.0000000000001"));
        assertThrows(InvalidInputException.class, () -> Money.parseRate("0.000000000000"));
    }
}
