package io.github.owncashflow.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** The secret that Prometheus sends to read the metrics. Whoever runs the server turns them on with METRICS_TOKEN. */
@Component
class MetricsToken {

    private static final String SETTING = "METRICS_TOKEN";
    private static final int MIN_LENGTH = 32;
    private static final String BEARER = "Bearer ";

    private final String token;

    MetricsToken(@Value("${" + SETTING + ":}") String token) {
        if (!token.isEmpty() && token.length() < MIN_LENGTH) {
            // Not the exception that other settings use, because Spring Boot would write the value to the log.
            throw new IllegalStateException(SETTING + " must have at least " + MIN_LENGTH
                    + " characters. Create one with: openssl rand -hex 32");
        }
        this.token = token;
    }

    /** Takes the value of the Authorization header. Accepts nothing while no token is set. */
    boolean isIn(@Nullable String authorization) {
        return !token.isEmpty()
                && authorization != null
                && authorization.startsWith(BEARER)
                // Takes the same time wherever the first difference is.
                && MessageDigest.isEqual(bytes(authorization.substring(BEARER.length())), bytes(token));
    }

    private static byte[] bytes(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }
}
