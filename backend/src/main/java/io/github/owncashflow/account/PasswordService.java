package io.github.owncashflow.account;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.session.PasswordAttempts;
import io.github.owncashflow.session.SessionUser;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.MinPasswordLength;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.StoredPassword;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import org.jspecify.annotations.Nullable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class PasswordService {

    /** The limit of bcrypt. */
    private static final int MAX_BYTES = 72;

    private final UserRepository userRepository;
    private final UserSessions userSessions;
    private final PasswordEncoder passwordEncoder;
    private final ActionLogService actionLogService;
    private final MinPasswordLength minPasswordLength;

    /**
     * Counted by session, and not together with sign-ins. Otherwise someone at the sign-in page, or with a stolen
     * phone, could stop the person from changing the password on another device.
     */
    private final PasswordAttempts attempts = new PasswordAttempts();

    PasswordService(
            UserRepository userRepository,
            UserSessions userSessions,
            PasswordEncoder passwordEncoder,
            ActionLogService actionLogService,
            MinPasswordLength minPasswordLength) {
        this.userRepository = userRepository;
        this.userSessions = userSessions;
        this.passwordEncoder = passwordEncoder;
        this.actionLogService = actionLogService;
        this.minPasswordLength = minPasswordLength;
    }

    /** Also ends all sessions of the user, and starts a new one for the request. */
    @Transactional
    void change(
            CurrentUser user, @Nullable String currentPassword, String newPassword, HttpServletRequest request) {
        // Not taken from the request's user: another request may have changed the password since.
        StoredPassword current = userRepository.lockPassword(user.id());

        // The owner may have reset the password since the request started. This person doesn't know the new one.
        if (!userSessions.exists(request.getSession().getId())) {
            throw new SessionEndedException();
        }

        // Someone who has to change the password has signed in with it before.
        boolean accepted = currentPassword == null
                ? current.changeRequired()
                : matchesWithinLimit(request.getSession().getId(), currentPassword, current.hash());
        if (!accepted) {
            throw new PasswordRejectedException("wrong-password", "The current password is missing or wrong.");
        }
        int minCharacters = minPasswordLength.characters();
        if (newPassword.codePointCount(0, newPassword.length()) < minCharacters) {
            throw notAllowed("The new password is too short. Use at least %d %s."
                    .formatted(minCharacters, minCharacters == 1 ? "character" : "characters"));
        }
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw notAllowed("The new password is too long. Use at most 72 characters, "
                    + "or fewer if some are not plain English letters, digits or symbols.");
        }
        if (passwordEncoder.matches(newPassword, current.hash())) {
            throw notAllowed("The new password must be different from the old one.");
        }

        userRepository.changePassword(user.id(), passwordEncoder.encode(newPassword));
        // The owner replaces the first password before there is a household, and so a log. Read again, because the
        // household may have been set up while this waited for the lock.
        userRepository.findActive(user.id()).map(CurrentUser::membership).ifPresent(household ->
                actionLogService.record(household.householdId(), user.id(), ActionType.PASSWORD_CHANGED,
                        user.id(), null, null));
        userSessions.endAll(user.id());
        SessionUser.startSession(user.id(), request);
    }

    private boolean matchesWithinLimit(String sessionId, String password, String hash) {
        if (!attempts.tryStart(sessionId)) {
            throw new TooManyAttemptsException();
        }
        boolean matches = passwordEncoder.matches(password, hash);
        if (matches) {
            attempts.takeBack(sessionId);
        }
        return matches;
    }

    private static PasswordRejectedException notAllowed(String reason) {
        return new PasswordRejectedException("password-not-allowed", reason);
    }

    static class SessionEndedException extends RuntimeException {
    }

    static class TooManyAttemptsException extends RuntimeException {
    }

    /** The message is shown to the person. */
    static class PasswordRejectedException extends RuntimeException {

        private final String code;

        private PasswordRejectedException(String code, String message) {
            super(message);
            this.code = code;
        }

        String code() {
            return code;
        }
    }
}
