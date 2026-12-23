package io.github.owncashflow.account;

import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.UserRepository;
import java.nio.charset.StandardCharsets;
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

    /** Also ends all sessions of the user, including the current one. */
    @Transactional
    void change(CurrentUser user, @Nullable String currentPassword, String newPassword) {
        String currentHash = userRepository.findCredentials(user.username()).orElseThrow().passwordHash();

        // Someone who has to change the password has just signed in with it.
        boolean mayBeMissing = user.passwordChangeRequired();
        if (currentPassword == null ? !mayBeMissing : !passwordEncoder.matches(currentPassword, currentHash)) {
            throw new PasswordRejectedException("wrong-password", "The current password is missing or wrong.");
        }
        if (newPassword.codePointCount(0, newPassword.length()) < MIN_CHARACTERS) {
            throw notAllowed("The new password is too short. Use at least 12 characters.");
        }
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw notAllowed("The new password is too long. Use at most 72 characters, "
                    + "or fewer if some are not plain English letters, digits or symbols.");
        }
        if (passwordEncoder.matches(newPassword, currentHash)) {
            throw notAllowed("The new password must be different from the old one.");
        }

        userRepository.changePassword(user.id(), passwordEncoder.encode(newPassword));
        userSessions.endAll(user.id());
    }

    private static PasswordRejectedException notAllowed(String reason) {
        return new PasswordRejectedException("password-not-allowed", reason);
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
