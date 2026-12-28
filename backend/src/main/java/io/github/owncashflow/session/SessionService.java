package io.github.owncashflow.session;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Starts the session after a password has been checked, and ends it when the person signs out. Records both. */
@Service
class SessionService {

    private final UserRepository userRepository;
    private final UserSessions userSessions;
    private final ActionLogService actionLogService;

    SessionService(
            UserRepository userRepository, UserSessions userSessions, ActionLogService actionLogService) {
        this.userRepository = userRepository;
        this.userSessions = userSessions;
        this.actionLogService = actionLogService;
    }

    /**
     * Checking a password takes a while. If it was replaced or the user deactivated since, this starts no
     * session and returns nothing. The lock makes later changes wait, so that they find the session and end it.
     */
    @Transactional
    Optional<CurrentUser> start(UUID userId, String checkedPasswordHash, HttpServletRequest request) {
        if (!userRepository.lockPassword(userId).hash().equals(checkedPasswordHash)) {
            return Optional.empty();
        }
        Optional<CurrentUser> user = userRepository.findActive(userId);
        user.ifPresent(active -> {
            // First, so that nobody gets a session if it can't be recorded.
            record(active, ActionType.SIGNED_IN);
            SessionUser.startSession(active.id(), request);
        });
        return user;
    }

    /** Records nothing if something else, such as a password reset, has ended the session since the request started. */
    @Transactional
    void end(CurrentUser user, HttpServletRequest request) {
        userRepository.lockPassword(user.id());
        HttpSession session = request.getSession();
        if (userSessions.exists(session.getId())) {
            // Read again, because the household may have been set up while this waited for the lock.
            userRepository.findActive(user.id()).ifPresent(current -> record(current, ActionType.SIGNED_OUT));
        }
        session.invalidate();
    }

    /** The log belongs to a household, so there is none before it is set up. */
    private void record(CurrentUser user, ActionType type) {
        if (user.membership() != null) {
            actionLogService.record(user.membership().householdId(), user.id(), type, user.id(), null, null);
        }
    }
}
