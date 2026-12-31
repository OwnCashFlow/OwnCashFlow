package io.github.owncashflow.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** That requests need the token is covered by {@link MetricsTest}. */
class MetricsTokenTest {

    @Test
    void withoutATokenNothingIsAccepted() {
        MetricsToken notSet = new MetricsToken("");

        assertFalse(notSet.isIn(null));
        assertFalse(notSet.isIn("Bearer "));
    }

    @Test
    void aShortTokenStopsTheBackendAndNamesTheSettingButNotTheValue() {
        String message = assertThrows(IllegalStateException.class, () -> new MetricsToken("x".repeat(31)))
                .getMessage();

        assertTrue(message.contains("METRICS_TOKEN must have at least 32 characters"), message);
        assertFalse(message.contains("xxx"), message);
        assertTrue(new MetricsToken("x".repeat(32)).isIn("Bearer " + "x".repeat(32)));
    }
}
