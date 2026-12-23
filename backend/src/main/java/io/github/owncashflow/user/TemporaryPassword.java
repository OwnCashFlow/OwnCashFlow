package io.github.owncashflow.user;

import java.security.SecureRandom;

/** Generates passwords that are easy to type, such as k7mq-x2vd-9hbt-w4nc. */
public final class TemporaryPassword {

    /** 32 characters without the look-alikes l, 1, o and 0, so each adds 5 bits: 80 in total. */
    private static final String CHARACTERS = "abcdefghijkmnpqrstuvwxyz23456789";
    private static final int LENGTH = 16;
    private static final int GROUP_LENGTH = 4;

    private static final SecureRandom RANDOM = new SecureRandom();

    private TemporaryPassword() {
    }

    public static String generate() {
        StringBuilder password = new StringBuilder();
        for (int i = 0; i < LENGTH; i++) {
            if (i > 0 && i % GROUP_LENGTH == 0) {
                password.append('-');
            }
            password.append(CHARACTERS.charAt(RANDOM.nextInt(CHARACTERS.length())));
        }
        return password.toString();
    }
}
