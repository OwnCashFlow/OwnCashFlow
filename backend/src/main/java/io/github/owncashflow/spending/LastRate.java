package io.github.owncashflow.spending;

import java.math.BigDecimal;
import java.time.LocalDate;

/** The exchange rate of the spending with the latest date in a foreign currency, as entered. */
record LastRate(String currency, BigDecimal rate, RateDirection direction, LocalDate spentOn) {
}
