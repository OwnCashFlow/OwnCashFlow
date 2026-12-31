package io.github.owncashflow.account;

import io.github.owncashflow.account.PasswordCheck.RejectedException;
import io.github.owncashflow.account.PasswordCheck.SessionEndedException;
import io.github.owncashflow.account.PasswordCheck.TooManyAttemptsException;
import io.github.owncashflow.account.TwoFactorService.WrongStateException;
import io.github.owncashflow.twofactor.Totp;
import io.github.owncashflow.user.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The second step at the caller's own sign-in. */
@RestController
@RequestMapping("/api/v1/account/two-factor")
class TwoFactorController {

    private final TwoFactorService twoFactorService;

    TwoFactorController(TwoFactorService twoFactorService) {
        this.twoFactorService = twoFactorService;
    }

    @GetMapping
    TwoFactorResponse twoFactor(@AuthenticationPrincipal CurrentUser user) {
        return new TwoFactorResponse(twoFactorService.isOn(user), twoFactorService.recoveryCodesLeft(user));
    }

    /** Doing this twice replaces the first secret. Two-factor sign-in is on only after the confirmation. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SecretResponse startTwoFactor(
            @RequestBody PasswordRequest body,
            @AuthenticationPrincipal CurrentUser user,
            HttpServletRequest request) {
        byte[] secret = twoFactorService.start(user, body.password(), request);
        return new SecretResponse(Totp.base32(secret), Totp.uri(user.username(), secret));
    }

    /** Spring Session sends the ID of the new session in the X-Auth-Token header. */
    @PostMapping("/confirmation")
    RecoveryCodesResponse confirmTwoFactor(
            @RequestBody CodeRequest body, @AuthenticationPrincipal CurrentUser user, HttpServletRequest request) {
        return new RecoveryCodesResponse(twoFactorService.confirm(user, body.code(), request));
    }

    @PostMapping("/recovery-codes")
    RecoveryCodesResponse renewRecoveryCodes(
            @RequestBody PasswordRequest body,
            @AuthenticationPrincipal CurrentUser user,
            HttpServletRequest request) {
        return new RecoveryCodesResponse(twoFactorService.renewRecoveryCodes(user, body.password(), request));
    }

    /** Not a DELETE, because it needs the password in a body. */
    @PostMapping("/deactivation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void turnOffTwoFactor(
            @RequestBody PasswordRequest body,
            @AuthenticationPrincipal CurrentUser user,
            HttpServletRequest request) {
        twoFactorService.turnOff(user, body.password(), request);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail rejected(RejectedException exception) {
        return problem(HttpStatus.BAD_REQUEST, exception.code(), exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.CONFLICT)
    ProblemDetail wrongState(WrongStateException exception) {
        return problem(HttpStatus.CONFLICT, exception.code(), exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
    ProblemDetail tooManyAttempts(TooManyAttemptsException exception) {
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.TOO_MANY_REQUESTS, "Too many failed attempts. Try again later.");
    }

    /** The same answer as to every later request with this session. */
    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    ProblemDetail sessionEnded(SessionEndedException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Sign in first.");
    }

    private static ProblemDetail problem(HttpStatus status, String code, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setProperty("code", code);
        return problem;
    }

    // Spring logs request and response bodies at debug level, so the ones below leave out everything secret.

    record PasswordRequest(String password) {

        PasswordRequest {
            Objects.requireNonNull(password, "password");
        }

        @Override
        public String toString() {
            return "PasswordRequest[]";
        }
    }

    record CodeRequest(String code) {

        CodeRequest {
            Objects.requireNonNull(code, "code");
        }

        @Override
        public String toString() {
            return "CodeRequest[]";
        }
    }

    record TwoFactorResponse(boolean enabled, int recoveryCodesLeft) {
    }

    /** The secret in Base32, to type into an authenticator app, and the address that opens the app with it. */
    record SecretResponse(String secret, String uri) {

        @Override
        public String toString() {
            return "SecretResponse[]";
        }
    }

    record RecoveryCodesResponse(List<String> recoveryCodes) {

        @Override
        public String toString() {
            return "RecoveryCodesResponse[]";
        }
    }
}
