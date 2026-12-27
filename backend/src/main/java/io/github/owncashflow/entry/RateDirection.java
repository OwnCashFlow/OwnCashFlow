package io.github.owncashflow.entry;

/** Which way round a person entered an exchange rate. */
enum RateDirection {

    /** 1 unit of the foreign currency costs the rate in the base currency. */
    TO_BASE,

    /** 1 unit of the base currency costs the rate in the foreign currency. */
    FROM_BASE
}
