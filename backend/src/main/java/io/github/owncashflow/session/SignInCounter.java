package io.github.owncashflow.session;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.EnumMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Counts sign-ins by result for the metrics, where many failures show that someone is guessing passwords. Never add a
 * username or anything else about the person.
 */
@Component
class SignInCounter {

    /** In the metrics, the names are in lower case. */
    enum Result {
        SUCCESS,
        /** Also an unknown username. */
        WRONG_PASSWORD,
        WRONG_CODE,
        /** Refused after too many wrong passwords or codes. */
        BLOCKED
    }

    private final Map<Result, Counter> counters = new EnumMap<>(Result.class);

    /** Adds all results at once, so that they start at 0 and the first failure is an increase. */
    SignInCounter(MeterRegistry meterRegistry) {
        for (Result result : Result.values()) {
            // Prometheus reads it as owncashflow_sign_ins_total.
            counters.put(result, Counter.builder("owncashflow.sign.ins")
                    .description("Sign-ins by result")
                    .tag("result", result.name().toLowerCase(Locale.ROOT))
                    .register(meterRegistry));
        }
    }

    void count(Result result) {
        counters.get(result).increment();
    }
}
