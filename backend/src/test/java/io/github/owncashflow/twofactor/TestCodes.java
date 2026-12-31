package io.github.owncashflow.twofactor;

import java.math.BigInteger;
import java.util.Arrays;

/** Stands in for an authenticator app: calculates codes from the secret that the API returned. */
public final class TestCodes {

    /** Never right, because a code has only digits. */
    public static final String WRONG = "12345x";

    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    private TestCodes() {
    }

    public static String current(String base32Secret) {
        return Totp.code(decode(base32Secret), System.currentTimeMillis() / 30_000);
    }

    private static byte[] decode(String base32Secret) {
        BigInteger number = BigInteger.ZERO;
        for (char character : base32Secret.toCharArray()) {
            number = number.shiftLeft(5).add(BigInteger.valueOf(BASE32.indexOf(character)));
        }
        byte[] bytes = number.toByteArray();
        byte[] secret = new byte[20];
        // The number may have a zero byte for the sign, or lack the zeros a secret starts with.
        byte[] digits = bytes.length > secret.length ? Arrays.copyOfRange(bytes, 1, bytes.length) : bytes;
        System.arraycopy(digits, 0, secret, secret.length - digits.length, digits.length);
        return secret;
    }
}
