package io.github.owncashflow.twofactor;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.OptionalLong;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class TotpTest {

    /** The secret of the test values in RFC 6238, appendix B. */
    private static final byte[] SECRET = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    private static final long STEP = 1_000_000;
    private static final Instant NOW = Instant.ofEpochSecond(STEP * 30 + 29);

    /** The RFC lists 8 digits. A code of 6 digits is the end of them. */
    @ParameterizedTest
    @CsvSource({
        "59, 94287082",
        "1111111109, 07081804",
        "1111111111, 14050471",
        "1234567890, 89005924",
        "2000000000, 69279037",
        "20000000000, 65353130"
    })
    void calculatesTheCodesOfTheRfc(long second, String code) {
        assertEquals(code.substring(2), Totp.code(SECRET, second / 30));
        assertEquals(OptionalLong.of(second / 30),
                Totp.matchingStep(SECRET, code.substring(2), Instant.ofEpochSecond(second), null));
    }

    @Test
    void acceptsTheCodeBeforeAndAfterTheCurrentOne() {
        assertEquals(OptionalLong.empty(), match(STEP - 2, null));
        assertEquals(OptionalLong.of(STEP - 1), match(STEP - 1, null));
        assertEquals(OptionalLong.of(STEP), match(STEP, null));
        assertEquals(OptionalLong.of(STEP + 1), match(STEP + 1, null));
        assertEquals(OptionalLong.empty(), match(STEP + 2, null));
    }

    @Test
    void refusesTheLastUsedCodeAndOlderOnes() {
        assertEquals(OptionalLong.empty(), match(STEP - 1, STEP));
        assertEquals(OptionalLong.empty(), match(STEP, STEP));
        assertEquals(OptionalLong.of(STEP + 1), match(STEP + 1, STEP));
    }

    @Test
    void ignoresSpacesButNothingElse() {
        String code = Totp.code(SECRET, STEP);
        assertEquals(OptionalLong.of(STEP),
                Totp.matchingStep(SECRET, code.substring(0, 3) + " " + code.substring(3), NOW, null));
        for (String wrong : new String[] {"", code.substring(1), code + "0", "код"}) {
            assertEquals(OptionalLong.empty(), Totp.matchingStep(SECRET, wrong, NOW, null));
        }
    }

    @Test
    void writesTheSecretInBase32() {
        assertEquals("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", Totp.base32(SECRET));
    }

    private static OptionalLong match(long stepOfCode, @Nullable Long lastUsedStep) {
        return Totp.matchingStep(SECRET, Totp.code(SECRET, stepOfCode), NOW, lastUsedStep);
    }
}
