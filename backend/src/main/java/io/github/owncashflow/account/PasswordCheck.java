package io.github.owncashflow.account;

import io.github.owncashflow.session.PasswordAttempts;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.StoredPassword;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** What comes before every change of how someone signs in. All these changes share one limit on wrong passwords. */
@Component
class PasswordCheck {

    private final UserRepository userRepository;
    private final UserSessions userSessions;
    private final PasswordEncoder passwordEncoder;

    /**
     * Counted by session, and not together with sign-ins. Otherwise someone at the sign-in page, or with a stolen
     * phone, could stop the person from changing the password on another device.
     */
    private final PasswordAttempts attempts = new PasswordAttempts();

    PasswordCheck(UserRepository userRepository, UserSessions userSessions, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.userSessions = userSessions;
        this.passwordEncoder = passwordEncoder;
    }

    /** Makes other such changes for this person wait until the caller's transaction ends. */
    @Transactional(propagation = Propagation.MANDATORY)
    StoredPassword lock(CurrentUser user, HttpServletRequest request) {
        // Not taken from the request's user: another request may have changed the password since.
        StoredPassword current = userRepository.lockPassword(user.id());
        // The owner may have reset the password or deactivated the person since the request started.
        if (!userSessions.exists(request.getSession().getId())) {
            throw new SessionEndedException();
        }
        return current;
    }

    /** Refuses a wrong password. */
    void require(String password, StoredPassword current, HttpServletRequest request) {
        String sessionId = request.getSession().getId();
        if (!attempts.tryStart(sessionId)) {
            throw new TooManyAttemptsException();
        }
        if (!passwordEncoder.matches(password, current.hash())) {
            throw wrongPassword();
        }
        attempts.takeBack(sessionId);
    }

    static RejectedException wrongPassword() {
        return new RejectedException("wrong-password", "The current password is missing or wrong.");
    }

    static class SessionEndedException extends RuntimeException {
    }

    /** Too many wrong passwords or codes. */
    static class TooManyAttemptsException extends RuntimeException {
    }

    /** The message is shown to the person. */
    static class RejectedException extends RuntimeException {

        private final String code;

        RejectedException(String code, String message) {
            super(message);
            this.code = code;
        }

        String code() {
            return code;
        }
    }
}
