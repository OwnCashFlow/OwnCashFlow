package io.github.owncashflow.twofactor;

import io.github.owncashflow.user.TemporaryPassword;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

/** Codes that each replace one from the authenticator app, once, for people who lost their phone. */
public final class RecoveryCodes {

    private static final int COUNT = 10;

    private RecoveryCodes() {
    }

    /** They look like temporary passwords, such as k7mq-x2vd-9hbt-w4nc, and are as hard to guess. */
    public static List<String> generate() {
        return Stream.generate(TemporaryPassword::generate).limit(COUNT).toList();
    }

    /** What is stored of a code. Capital letters, spaces and hyphens don't matter, because people type the codes. */
    static byte[] hash(String code) {
        String normalized = code.toLowerCase(Locale.ROOT).replaceAll("[\\s-]", "");
        try {
            return MessageDigest.getInstance("SHA-256").digest(normalized.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("Every Java platform has SHA-256.", exception);
        }
    }
}
