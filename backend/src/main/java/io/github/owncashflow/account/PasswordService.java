package io.github.owncashflow.account;

import io.github.owncashflow.session.SessionUser;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.StoredPassword;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class PasswordService {

    private static final int MIN_CHARACTERS = 12;

    /** The limit of bcrypt. */
    private static final int MAX_BYTES = 72;

    private final UserRepository userRepository;
    private final UserSessions userSessions;
    private final PasswordEncoder passwordEncoder;

    PasswordService(UserRepository userRepository, UserSessions userSessions, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.userSessions = userSessions;
        this.passwordEncoder = passwordEncoder;
    }

    /** Also ends all sessions of the user, and starts a new one for the request. */
    @Transactional
    void change(
            UUID userId, @Nullable String currentPassword, String newPassword, HttpServletRequest request) {
        // Not taken from the request's user: another request may have changed the password since.
        StoredPassword current = userRepository.lockPassword(userId);

        // The owner may have reset the password since the request started. This person doesn't know the new one.
        if (!userSessions.exists(request.getSession().getId())) {
            throw new SessionEndedException();
        }

        // Someone who has to change the password has signed in with it before.
        boolean accepted = currentPassword == null
                ? current.changeRequired()
                : passwordEncoder.matches(currentPassword, current.hash());
        if (!accepted) {
            throw new PasswordRejectedException("wrong-password", "The current password is missing or wrong.");
        }
        if (newPassword.codePointCount(0, newPassword.length()) < MIN_CHARACTERS) {
            throw notAllowed("The new password is too short. Use at least 12 characters.");
        }
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw notAllowed("The new password is too long. Use at most 72 characters, "
                    + "or fewer if some are not plain English letters, digits or symbols.");
        }
        if (passwordEncoder.matches(newPassword, current.hash())) {
            throw notAllowed("The new password must be different from the old one.");
        }

        userRepository.changePassword(userId, passwordEncoder.encode(newPassword));
        userSessions.endAll(userId);
        SessionUser.startSession(userId, request);
    }

    private static PasswordRejectedException notAllowed(String reason) {
        return new PasswordRejectedException("password-not-allowed", reason);
    }

    static class SessionEndedException extends RuntimeException {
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
