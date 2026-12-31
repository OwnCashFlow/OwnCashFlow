package io.github.owncashflow.account;

import io.github.owncashflow.account.PasswordCheck.RejectedException;
import io.github.owncashflow.account.PasswordCheck.TooManyAttemptsException;
import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.session.PasswordAttempts;
import io.github.owncashflow.session.SessionUser;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.twofactor.RecoveryCodes;
import io.github.owncashflow.twofactor.Totp;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.twofactor.TwoFactorRepository.TwoFactor;
import io.github.owncashflow.user.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.OptionalLong;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lets people turn the second step at their own sign-in on and off. */
@Service
class TwoFactorService {

    private final TwoFactorRepository twoFactorRepository;
    private final PasswordCheck passwordCheck;
    private final PasswordAttempts codeAttempts;
    private final UserSessions userSessions;
    private final ActionLogService actionLogService;

    TwoFactorService(
            TwoFactorRepository twoFactorRepository,
            PasswordCheck passwordCheck,
            PasswordAttempts codeAttempts,
            UserSessions userSessions,
            ActionLogService actionLogService) {
        this.twoFactorRepository = twoFactorRepository;
        this.passwordCheck = passwordCheck;
        this.codeAttempts = codeAttempts;
        this.userSessions = userSessions;
        this.actionLogService = actionLogService;
    }

    boolean isOn(CurrentUser user) {
        return twoFactorRepository.find(user.id()).filter(TwoFactor::confirmed).isPresent();
    }

    int recoveryCodesLeft(CurrentUser user) {
        return twoFactorRepository.countRecoveryCodes(user.id());
    }

    /** Returns a new secret for the authenticator app. Nothing else changes until {@link #confirm}. */
    @Transactional
    byte[] start(CurrentUser user, String password, HttpServletRequest request) {
        passwordCheck.require(password, passwordCheck.lock(user, request), request);
        if (isOn(user)) {
            throw new WrongStateException("already-on", "Two-factor sign-in is already on.");
        }
        byte[] secret = Totp.newSecret();
        twoFactorRepository.start(user.id(), secret);
        // Wrong codes for an earlier secret, for example because of a wrong clock, say nothing about this one.
        codeAttempts.forget(user.username());
        return secret;
    }

    /**
     * Turns it on if the code is right, so that nobody is locked out by an app that isn't set up. Also ends all
     * sessions of the user, and starts a new one for the request. Returns the recovery codes.
     */
    @Transactional
    List<String> confirm(CurrentUser user, String code, HttpServletRequest request) {
        passwordCheck.lock(user, request);
        TwoFactor waiting = twoFactorRepository.find(user.id())
                .filter(found -> !found.confirmed())
                .orElseThrow(() -> new WrongStateException("not-started", "Start turning on two-factor sign-in first."));

        if (!codeAttempts.tryStart(user.username())) {
            throw new TooManyAttemptsException();
        }
        OptionalLong step = Totp.matchingStep(waiting.secret(), code, Instant.now(), waiting.lastUsedStep());
        if (step.isEmpty()) {
            throw new RejectedException("wrong-code",
                    "The code is wrong. Check that the clocks of the phone and the server are right.");
        }
        // Mistakes while setting up the app must not count towards the limit at sign-in.
        codeAttempts.forget(user.username());

        twoFactorRepository.confirm(user.id(), step.getAsLong());
        List<String> recoveryCodes = replaceRecoveryCodes(user);
        record(user, ActionType.TWO_FACTOR_TURNED_ON);
        userSessions.endAll(user.id());
        SessionUser.startSession(user.id(), request);
        return recoveryCodes;
    }

    /** Returns new recovery codes. The old ones stop working. */
    @Transactional
    List<String> renewRecoveryCodes(CurrentUser user, String password, HttpServletRequest request) {
        passwordCheck.require(password, passwordCheck.lock(user, request), request);
        if (!isOn(user)) {
            throw new WrongStateException("not-on", "Two-factor sign-in is not on.");
        }
        List<String> recoveryCodes = replaceRecoveryCodes(user);
        record(user, ActionType.RECOVERY_CODES_REPLACED);
        return recoveryCodes;
    }

    /** Also forgets a secret that still waits for its first code. Only a real change is recorded. */
    @Transactional
    void turnOff(CurrentUser user, String password, HttpServletRequest request) {
        passwordCheck.require(password, passwordCheck.lock(user, request), request);
        if (twoFactorRepository.delete(user.id())) {
            record(user, ActionType.TWO_FACTOR_TURNED_OFF);
        }
        codeAttempts.forget(user.username());
    }

    private List<String> replaceRecoveryCodes(CurrentUser user) {
        List<String> recoveryCodes = RecoveryCodes.generate();
        twoFactorRepository.replaceRecoveryCodes(user.id(), recoveryCodes);
        return recoveryCodes;
    }

    private void record(CurrentUser user, ActionType type) {
        // The access rules let only members of a household use these endpoints.
        actionLogService.record(Objects.requireNonNull(user.membership()).householdId(), user.id(), type, user.id(),
                null, null);
    }

    /** The message is shown to the person. */
    static class WrongStateException extends RuntimeException {

        private final String code;

        private WrongStateException(String code, String message) {
            super(message);
            this.code = code;
        }

        String code() {
            return code;
        }
    }
}
