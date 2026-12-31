package io.github.owncashflow.twofactor;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.OptionalLong;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.jspecify.annotations.Nullable;

/**
 * The codes of an authenticator app, which calculates them from the time and a secret it shares with the server
 * (RFC 6238). With the values that every app supports: SHA-1, 6 digits and a new code every 30 seconds.
 */
public final class Totp {

    private static final int SECRET_BYTES = 20;
    private static final int STEP_SECONDS = 30;
    /** How many codes before and after the current one count too, for clocks that differ a little. */
    private static final int TOLERATED_STEPS = 1;

    /** The alphabet of Base32 (RFC 4648), in which authenticator apps expect the secret. */
    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    private static final SecureRandom RANDOM = new SecureRandom();

    private Totp() {
    }

    public static byte[] newSecret() {
        byte[] secret = new byte[SECRET_BYTES];
        RANDOM.nextBytes(secret);
        return secret;
    }

    /**
     * Returns the 30 seconds, counted since 1970, that the entered code belongs to, or nothing if it is wrong. Codes
     * of the last used step and older ones are wrong, so store the result to let every code work only once. Spaces
     * don't matter, because the apps show the code in two groups.
     */
    public static OptionalLong matchingStep(byte[] secret, String entered, Instant now, @Nullable Long lastUsedStep) {
        byte[] code = entered.replace(" ", "").getBytes(StandardCharsets.UTF_8);
        long current = Math.floorDiv(now.getEpochSecond(), STEP_SECONDS);
        for (long step = current - TOLERATED_STEPS; step <= current + TOLERATED_STEPS; step++) {
            boolean unused = lastUsedStep == null || step > lastUsedStep;
            if (unused && MessageDigest.isEqual(code(secret, step).getBytes(StandardCharsets.UTF_8), code)) {
                return OptionalLong.of(step);
            }
        }
        return OptionalLong.empty();
    }

    static String code(byte[] secret, long step) {
        byte[] hash = hmac(secret, ByteBuffer.allocate(Long.BYTES).putLong(step).array());
        // The last 4 bits say where to read the 31 bits that make the code (RFC 4226, section 5.3).
        int offset = hash[hash.length - 1] & 0xf;
        int number = ByteBuffer.wrap(hash).getInt(offset) & Integer.MAX_VALUE;
        return String.format(Locale.ROOT, "%06d", number % 1_000_000);
    }

    private static byte[] hmac(byte[] secret, byte[] message) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(secret, "HmacSHA1"));
            return mac.doFinal(message);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Every Java platform has HmacSHA1.", exception);
        }
    }

    /** The secret as people type it into an app. Its 20 bytes are exactly 32 characters, so there is no padding. */
    public static String base32(byte[] secret) {
        StringBuilder text = new StringBuilder();
        int buffer = 0;
        int bits = 0;
        for (byte next : secret) {
            buffer = buffer << Byte.SIZE | next & 0xff;
            bits += Byte.SIZE;
            while (bits >= 5) {
                bits -= 5;
                text.append(BASE32.charAt(buffer >> bits & 0x1f));
            }
            // Only the bits that are left, so that the buffer never overflows.
            buffer &= (1 << bits) - 1;
        }
        return text.toString();
    }

    /** The address that opens an authenticator app or is shown as a QR code. Usernames need no escaping. */
    public static String uri(String username, byte[] secret) {
        return "otpauth://totp/OwnCashFlow:%s?secret=%s&issuer=OwnCashFlow".formatted(username, base32(secret));
    }
}
