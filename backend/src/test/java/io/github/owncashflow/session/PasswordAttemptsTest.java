package io.github.owncashflow.session;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class PasswordAttemptsTest {

    private Instant now = Instant.parse("2026-01-01T12:00:00Z");
    private final PasswordAttempts attempts = new PasswordAttempts(() -> now, PasswordAttempts.PERIOD);

    @Test
    void blocksWhileTheLastTenFailuresAreWithin15Minutes() {
        fail("alex", 1);
        now = now.plus(Duration.ofMinutes(10));
        fail("alex", 9);
        assertFalse(attempts.tryStart("alex"));

        now = now.plus(Duration.ofMinutes(5)).minusMillis(1);
        assertFalse(attempts.tryStart("alex"));

        // Only the first failure is 15 minutes old, so there is room for only one more.
        now = now.plusMillis(1);
        fail("alex", 1);
        assertFalse(attempts.tryStart("alex"));

        now = now.plus(Duration.ofMinutes(10));
        fail("alex", 9);
        assertFalse(attempts.tryStart("alex"));
    }

    @Test
    void forgetsTheUsernameTriedLongestAgoWhenThereAreTooMany() {
        fail("first", PasswordAttempts.MAX_FAILURES);
        fail("second", PasswordAttempts.MAX_FAILURES);
        for (int i = 0; i < PasswordAttempts.MAX_USERNAMES - 2; i++) {
            fail("made-up-" + i, 1);
        }
        assertFalse(attempts.tryStart("first"));

        fail("one-more", 1);

        assertFalse(attempts.tryStart("first"));
        assertTrue(attempts.tryStart("second"));
    }

    private void fail(String username, int times) {
        for (int i = 0; i < times; i++) {
            assertTrue(attempts.tryStart(username));
        }
    }
}
