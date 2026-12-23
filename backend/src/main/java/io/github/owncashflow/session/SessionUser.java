package io.github.owncashflow.session;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.Optional;
import java.util.UUID;
import org.springframework.session.FindByIndexNameSessionRepository;

/** The user ID, which is all that a session holds. */
public final class SessionUser {

    /** Spring Session copies this attribute to a column of its own, so sessions can be found by user. */
    private static final String ATTRIBUTE = FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME;

    private SessionUser() {
    }

    /**
     * Never continues the session of the request, whose ID someone else may know, but ends it. Call it in the
     * transaction that has locked the user. Otherwise a reset at the same time could miss the new session.
     */
    public static void startSession(UUID userId, HttpServletRequest request) {
        HttpSession existing = request.getSession(false);
        if (existing != null) {
            existing.invalidate();
        }
        request.getSession().setAttribute(ATTRIBUTE, userId.toString());
    }

    public static Optional<UUID> idFrom(HttpServletRequest request) {
        return Optional.ofNullable(request.getSession(false))
                .map(session -> (String) session.getAttribute(ATTRIBUTE))
                .map(UUID::fromString);
    }
}
