package io.github.owncashflow.session;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** All sessions of a user, on every device. */
@Repository
public class UserSessions {

    private final JdbcClient jdbcClient;

    UserSessions(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /**
     * Takes part in the caller's transaction, unlike Spring Session's repository. Requests that are still
     * running can't bring a deleted session back: Spring Session only updates it.
     */
    public void endAll(UUID userId) {
        jdbcClient.sql("DELETE FROM spring_session WHERE principal_name = :userId")
                .param("userId", userId.toString())
                .update();
    }
}
