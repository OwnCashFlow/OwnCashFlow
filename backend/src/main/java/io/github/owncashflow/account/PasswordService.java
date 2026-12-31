package io.github.owncashflow.account;

import io.github.owncashflow.account.PasswordCheck.RejectedException;
import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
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
    private final PasswordCheck passwordCheck;

    PasswordService(
            UserRepository userRepository,
            UserSessions userSessions,
            PasswordEncoder passwordEncoder,
            ActionLogService actionLogService,
            MinPasswordLength minPasswordLength,
            PasswordCheck passwordCheck) {
        this.userRepository = userRepository;
        this.userSessions = userSessions;
        this.passwordEncoder = passwordEncoder;
        this.actionLogService = actionLogService;
        this.minPasswordLength = minPasswordLength;
        this.passwordCheck = passwordCheck;
    }

    /** Also ends all sessions of the user, and starts a new one for the request. */
    @Transactional
    void change(
            CurrentUser user, @Nullable String currentPassword, String newPassword, HttpServletRequest request) {
        StoredPassword current = passwordCheck.lock(user, request);
        if (currentPassword != null) {
            passwordCheck.require(currentPassword, current, request);
        } else if (!current.changeRequired()) {
            // Only someone who has to change the password may leave it out, having just signed in with it.
            throw PasswordCheck.wrongPassword();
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

    private static RejectedException notAllowed(String reason) {
        return new RejectedException("password-not-allowed", reason);
    }
}
