package io.github.owncashflow.session;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.session.SessionService.CodeRejectedException;
import io.github.owncashflow.session.SessionService.TooManyAttemptsException;
import io.github.owncashflow.session.SignInCounter.Result;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.MinPasswordLength;
import io.github.owncashflow.user.Role;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.Credentials;
import io.github.owncashflow.user.Username;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Signing in and out. Spring Session sends the ID of a new session in the X-Auth-Token header. */
@RestController
@RequestMapping("/api/v1/session")
class SessionController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordAttempts signInAttempts;
    private final SessionService sessionService;
    private final ActionLogService actionLogService;
    private final MinPasswordLength minPasswordLength;
    private final SignInCounter signInCounter;
    private final String hashForUnknownUsers;

    SessionController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            PasswordAttempts signInAttempts,
            SessionService sessionService,
            ActionLogService actionLogService,
            MinPasswordLength minPasswordLength,
            SignInCounter signInCounter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.signInAttempts = signInAttempts;
        this.sessionService = sessionService;
        this.actionLogService = actionLogService;
        this.minPasswordLength = minPasswordLength;
        this.signInCounter = signInCounter;
        this.hashForUnknownUsers = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @PostMapping
    SessionResponse signIn(@RequestBody SignInRequest signIn, HttpServletRequest request) {
        return response(signInAndCount(Username.normalize(signIn.username()), signIn, request));
    }

    /** A right password without a code isn't counted, because the person is still signing in. */
    private CurrentUser signInAndCount(String username, SignInRequest signIn, HttpServletRequest request) {
        try {
            CurrentUser user = signInWithinLimit(username, signIn, request);
            signInCounter.count(Result.SUCCESS);
            return user;
        } catch (BadCredentialsException exception) {
            signInCounter.count(Result.WRONG_PASSWORD);
            throw exception;
        } catch (CodeRejectedException exception) {
            if (exception.isWrongCode()) {
                signInCounter.count(Result.WRONG_CODE);
            }
            throw exception;
        } catch (TooManyAttemptsException exception) {
            signInCounter.count(Result.BLOCKED);
            throw exception;
        }
    }

    /**
     * Only wrong credentials count towards the limit, not a success or an unavailable database. A missing or wrong
     * code doesn't either, because the password was right. Wrong codes have a limit of their own.
     */
    private CurrentUser signInWithinLimit(String username, SignInRequest signIn, HttpServletRequest request) {
        if (!signInAttempts.tryStart(username)) {
            throw new TooManyAttemptsException();
        }
        boolean wrongCredentials = false;
        try {
            return signIn(username, signIn, request);
        } catch (BadCredentialsException exception) {
            wrongCredentials = true;
            throw exception;
        } finally {
            if (!wrongCredentials) {
                signInAttempts.takeBack(username);
            }
        }
    }

    /** Checks a password in every case, so that the time taken doesn't reveal which usernames exist. */
    private CurrentUser signIn(String username, SignInRequest signIn, HttpServletRequest request) {
        // A name that can't exist may contain characters that the database refuses.
        Optional<Credentials> credentials = Optional.of(username)
                .filter(Username::isValid)
                .flatMap(userRepository::findCredentials);
        String hash = credentials.map(Credentials::passwordHash).orElse(hashForUnknownUsers);
        boolean passwordMatches = passwordEncoder.matches(signIn.password(), hash);

        return credentials
                .filter(found -> passwordMatches)
                .flatMap(found -> sessionService.start(found.id(), found.passwordHash(), signIn.code(), request))
                .orElseThrow(() -> new BadCredentialsException("Wrong username or password."));
    }

    @GetMapping
    SessionResponse session(@AuthenticationPrincipal CurrentUser user) {
        return response(user);
    }

    private SessionResponse response(CurrentUser user) {
        return SessionResponse.of(user, actionLogService.isOn(), minPasswordLength.characters());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void signOut(@AuthenticationPrincipal CurrentUser user, HttpServletRequest request) {
        sessionService.end(user, request);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    ProblemDetail wrongCredentials(BadCredentialsException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    ProblemDetail codeRejected(CodeRejectedException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, exception.getMessage());
        problem.setProperty("code", exception.code());
        return problem;
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
    ProblemDetail tooManyAttempts(TooManyAttemptsException exception) {
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.TOO_MANY_REQUESTS, "Too many failed attempts. Try again later.");
    }

    /** The code is one from the authenticator app or a recovery code, for people with two-factor sign-in. */
    record SignInRequest(String username, String password, @Nullable String code) {

        /**
         * A missing field or an empty password gives 400. The password encoder rejects an empty one without the
         * usual work, so made-up names could otherwise quickly push a blocked one out of {@link PasswordAttempts}.
         */
        SignInRequest {
            Objects.requireNonNull(username, "username");
            Objects.requireNonNull(password, "password");
            if (password.isEmpty()) {
                throw new IllegalArgumentException("The password is empty.");
            }
        }

        /** Spring logs request bodies at debug level, so the password and the code are left out. */
        @Override
        public String toString() {
            return "SignInRequest[username=" + username + "]";
        }
    }

    record SessionResponse(
            User user, boolean passwordChangeRequired, int minPasswordLength, @Nullable Household household) {

        record User(UUID id, String username, String displayName) {
        }

        /** The notice about the log is required until the user has confirmed it, but never while the log is off. */
        record Household(
                UUID id, String name, String baseCurrency, Role role, boolean logEnabled, boolean logNoticeRequired) {
        }

        static SessionResponse of(CurrentUser user, boolean logEnabled, int minPasswordLength) {
            return new SessionResponse(
                    new User(user.id(), user.username(), user.displayName()),
                    user.passwordChangeRequired(),
                    minPasswordLength,
                    household(user.membership(), logEnabled));
        }

        private static @Nullable Household household(@Nullable Membership membership, boolean logEnabled) {
            return membership == null ? null : new Household(
                    membership.householdId(),
                    membership.householdName(),
                    membership.baseCurrency(),
                    membership.role(),
                    logEnabled,
                    logEnabled && !membership.logNoticeConfirmed());
        }
    }
}
