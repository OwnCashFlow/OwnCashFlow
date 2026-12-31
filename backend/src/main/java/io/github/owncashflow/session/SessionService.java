package io.github.owncashflow.session;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.twofactor.Totp;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.twofactor.TwoFactorRepository.TwoFactor;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Checks the second step and starts the session after a password has been checked, and ends it when the person signs
 * out. Records both.
 */
@Service
class SessionService {

    private final UserRepository userRepository;
    private final UserSessions userSessions;
    private final TwoFactorRepository twoFactorRepository;
    private final PasswordAttempts codeAttempts;
    private final ActionLogService actionLogService;

    SessionService(
            UserRepository userRepository,
            UserSessions userSessions,
            TwoFactorRepository twoFactorRepository,
            PasswordAttempts codeAttempts,
            ActionLogService actionLogService) {
        this.userRepository = userRepository;
        this.userSessions = userSessions;
        this.twoFactorRepository = twoFactorRepository;
        this.codeAttempts = codeAttempts;
        this.actionLogService = actionLogService;
    }

    /**
     * Checking a password takes a while. If it was replaced or the user deactivated since, this starts no
     * session and returns nothing. The lock makes later changes wait, so that they find the session and end it. It
     * also makes another sign-in with the same code wait until the code is marked as used.
     */
    @Transactional
    Optional<CurrentUser> start(
            UUID userId, String checkedPasswordHash, @Nullable String code, HttpServletRequest request) {
        if (!userRepository.lockPassword(userId).hash().equals(checkedPasswordHash)) {
            return Optional.empty();
        }
        Optional<CurrentUser> user = userRepository.findActive(userId);
        user.ifPresent(active -> {
            ActionType type = checkSecondStep(active, code);
            // First, so that nobody gets a session if it can't be recorded.
            record(active, type);
            SessionUser.startSession(active.id(), request);
        });
        return user;
    }

    /** Does nothing without two-factor sign-in. Otherwise uses up the code. Returns how the sign-in is recorded. */
    private ActionType checkSecondStep(CurrentUser user, @Nullable String code) {
        Optional<TwoFactor> twoFactor = twoFactorRepository.find(user.id()).filter(TwoFactor::confirmed);
        if (twoFactor.isEmpty()) {
            return ActionType.SIGNED_IN;
        }
        if (code == null || code.isBlank()) {
            throw new CodeRejectedException("code-required", "Enter the code from your authenticator app.");
        }
        if (!codeAttempts.tryStart(user.username())) {
            throw new TooManyAttemptsException();
        }
        boolean wrongCode = false;
        try {
            Optional<ActionType> type = useCode(user, twoFactor.get(), code);
            wrongCode = type.isEmpty();
            return type.orElseThrow(() -> new CodeRejectedException(
                    CodeRejectedException.WRONG_CODE, "The code is wrong or was already used."));
        } finally {
            // Not after a problem with the database. After a right code, earlier wrong ones still count. Otherwise
            // each sign-in of the person would allow ten more guesses.
            if (!wrongCode) {
                codeAttempts.takeBack(user.username());
            }
        }
    }

    /** Returns how the sign-in is recorded, or nothing if the code is wrong. */
    private Optional<ActionType> useCode(CurrentUser user, TwoFactor twoFactor, String code) {
        OptionalLong step = Totp.matchingStep(twoFactor.secret(), code, Instant.now(), twoFactor.lastUsedStep());
        if (step.isPresent()) {
            twoFactorRepository.markUsed(user.id(), step.getAsLong());
            return Optional.of(ActionType.SIGNED_IN);
        }
        return twoFactorRepository.useRecoveryCode(user.id(), code)
                ? Optional.of(ActionType.SIGNED_IN_WITH_RECOVERY_CODE)
                : Optional.empty();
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

    /** Too many wrong passwords or codes. */
    static class TooManyAttemptsException extends RuntimeException {
    }

    /** The password was right, but the code is missing or wrong. The message is shown to the person. */
    static class CodeRejectedException extends RuntimeException {

        private static final String WRONG_CODE = "wrong-code";

        private final String code;

        private CodeRejectedException(String code, String message) {
            super(message);
            this.code = code;
        }

        /** Tells clients the reason. Not the code that was entered. */
        String code() {
            return code;
        }

        /** False if none was entered. */
        boolean isWrongCode() {
            return WRONG_CODE.equals(code);
        }
    }
}
