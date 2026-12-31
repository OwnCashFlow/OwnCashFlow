package io.github.owncashflow.twofactor;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * The second step at sign-in of each person who has turned it on or is about to. Lock the user before a change, as
 * for the password, so that two changes at the same moment can't mix.
 */
@Repository
public class TwoFactorRepository {

    private final JdbcClient jdbcClient;

    TwoFactorRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Only the commands on the host can run after an update, but before the app has added the table. */
    public boolean hasTable() {
        return jdbcClient.sql("SELECT to_regclass('two_factor') IS NOT NULL").query(Boolean.class).single();
    }

    /** Also finds one that isn't confirmed yet. */
    public Optional<TwoFactor> find(UUID userId) {
        return jdbcClient.sql("SELECT secret, confirmed, last_used_step FROM two_factor WHERE user_id = :userId")
                .param("userId", userId)
                .query((row, rowNumber) -> new TwoFactor(
                        row.getBytes("secret"),
                        row.getBoolean("confirmed"),
                        row.getObject("last_used_step", Long.class)))
                .optional();
    }

    /** Stores a secret that waits for its first right code, and replaces one that still waits. */
    public void start(UUID userId, byte[] secret) {
        jdbcClient.sql("""
                        INSERT INTO two_factor (user_id, secret) VALUES (:userId, :secret)
                        ON CONFLICT (user_id) DO UPDATE SET secret = excluded.secret WHERE NOT two_factor.confirmed
                        """)
                .param("userId", userId)
                .param("secret", secret)
                .update();
    }

    /** Turns it on. The step is that of the code entered, which can't be used again. */
    public void confirm(UUID userId, long usedStep) {
        jdbcClient.sql("UPDATE two_factor SET confirmed = TRUE, last_used_step = :usedStep WHERE user_id = :userId")
                .param("userId", userId)
                .param("usedStep", usedStep)
                .update();
    }

    /** Remembers the step of the code entered, so that this code and older ones can't be used again. */
    public void markUsed(UUID userId, long usedStep) {
        jdbcClient.sql("UPDATE two_factor SET last_used_step = :usedStep WHERE user_id = :userId")
                .param("userId", userId)
                .param("usedStep", usedStep)
                .update();
    }

    /** Deletes the secret and the recovery codes. Returns whether it was on. */
    public boolean delete(UUID userId) {
        return jdbcClient.sql("DELETE FROM two_factor WHERE user_id = :userId RETURNING confirmed")
                .param("userId", userId)
                .query(Boolean.class)
                .optional()
                .orElse(false);
    }

    /** Stores only the hashes of the new codes. The old ones stop working. */
    public void replaceRecoveryCodes(UUID userId, List<String> codes) {
        jdbcClient.sql("DELETE FROM recovery_code WHERE user_id = :userId").param("userId", userId).update();
        for (String code : codes) {
            jdbcClient.sql("INSERT INTO recovery_code (user_id, code_hash) VALUES (:userId, :hash)")
                    .param("userId", userId)
                    .param("hash", RecoveryCodes.hash(code))
                    .update();
        }
    }

    /** Deletes the code, so that it works only once. Returns false if it isn't one of the person's codes. */
    public boolean useRecoveryCode(UUID userId, String code) {
        return jdbcClient.sql("DELETE FROM recovery_code WHERE user_id = :userId AND code_hash = :hash")
                .param("userId", userId)
                .param("hash", RecoveryCodes.hash(code))
                .update() == 1;
    }

    public int countRecoveryCodes(UUID userId) {
        return jdbcClient.sql("SELECT count(*) FROM recovery_code WHERE user_id = :userId")
                .param("userId", userId)
                .query(Integer.class)
                .single();
    }

    /** The last used step is null until the first right code. */
    public record TwoFactor(byte[] secret, boolean confirmed, @Nullable Long lastUsedStep) {

        /** Keeps the secret out of logs. */
        @Override
        public String toString() {
            return "TwoFactor[confirmed=" + confirmed + "]";
        }
    }
}
