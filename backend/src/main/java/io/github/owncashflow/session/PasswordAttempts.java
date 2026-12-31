package io.github.owncashflow.session;

import java.time.Duration;
import java.time.Instant;
import java.time.InstantSource;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Limits how often someone can try to guess a password or a code of the second step. Counts by username, or by another
 * name for who is trying, such as a session ID. Forgotten when the app restarts.
 */
public class PasswordAttempts {

    static final int MAX_FAILURES = 10;
    static final Duration PERIOD = Duration.ofMinutes(15);
    static final int MAX_USERNAMES = 10_000;

    /** One more than a username can have, so that a shortened name is never that of a real user. */
    private static final int MAX_NAME_LENGTH = 33;

    private final InstantSource clock;
    private final Duration period;

    /** When the latest failures of a username happened, oldest first. The username tried longest ago comes first. */
    private final Map<String, Deque<Instant>> failures = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Deque<Instant>> eldest) {
            return size() > MAX_USERNAMES;
        }
    };

    public PasswordAttempts() {
        this(PERIOD);
    }

    PasswordAttempts(Duration period) {
        this(InstantSource.system(), period);
    }

    PasswordAttempts(InstantSource clock, Duration period) {
        this.clock = clock;
        this.period = period;
    }

    /**
     * Returns false if the username is blocked. Otherwise the attempt counts as failed until {@link #takeBack} is
     * called, so that attempts at the same moment can't exceed the limit together.
     */
    public synchronized boolean tryStart(String username) {
        Instant now = clock.instant();
        Deque<Instant> latest = failures.computeIfAbsent(shorten(username), name -> new ArrayDeque<>());
        if (latest.size() == MAX_FAILURES) {
            if (latest.getFirst().plus(period).isAfter(now)) {
                return false;
            }
            latest.removeFirst();
        }
        latest.addLast(now);
        return true;
    }

    /** The latest attempt for the username didn't fail because of a wrong password or username. */
    public synchronized void takeBack(String username) {
        failures.computeIfPresent(shorten(username), (name, latest) -> {
            latest.pollLast();
            return latest.isEmpty() ? null : latest;
        });
    }

    /** Lifts the block of a username, if there is one. */
    public synchronized void forget(String username) {
        failures.remove(shorten(username));
    }

    /** Anyone can send names of any length. */
    private static String shorten(String username) {
        return username.substring(0, Math.min(username.length(), MAX_NAME_LENGTH));
    }
}
