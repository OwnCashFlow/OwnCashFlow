package io.github.owncashflow.session;

import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.Role;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.Credentials;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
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

    /** The same as in the table app_user. */
    private static final Pattern USERNAME = Pattern.compile("[a-z0-9][a-z0-9._-]{0,31}");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final SignInAttempts signInAttempts;
    private final String hashForUnknownUsers;

    SessionController(
            UserRepository userRepository, PasswordEncoder passwordEncoder, SignInAttempts signInAttempts) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.signInAttempts = signInAttempts;
        this.hashForUnknownUsers = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @PostMapping
    SessionResponse signIn(@RequestBody SignInRequest signIn, HttpServletRequest request) {
        CurrentUser user = authenticateWithinLimit(signIn.username().toLowerCase(Locale.ROOT), signIn.password());

        // Never continues an existing session, whose ID someone else may know.
        HttpSession existing = request.getSession(false);
        if (existing != null) {
            existing.invalidate();
        }
        SessionUser.store(user.id(), request.getSession());
        return SessionResponse.of(user);
    }

    /** Only wrong credentials count towards the limit, not a success or an unavailable database. */
    private CurrentUser authenticateWithinLimit(String username, String password) {
        if (!signInAttempts.tryStart(username)) {
            throw new TooManyAttemptsException();
        }
        boolean wrongCredentials = false;
        try {
            return authenticate(username, password);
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
    private CurrentUser authenticate(String username, String password) {
        // A name that can't exist may contain characters that the database refuses.
        Optional<Credentials> credentials = Optional.of(username)
                .filter(name -> USERNAME.matcher(name).matches())
                .flatMap(userRepository::findCredentials);
        String hash = credentials.map(Credentials::passwordHash).orElse(hashForUnknownUsers);
        boolean passwordMatches = passwordEncoder.matches(password, hash);

        return credentials
                .filter(found -> passwordMatches)
                .flatMap(found -> userRepository.findActive(found.id()))
                .orElseThrow(() -> new BadCredentialsException("Wrong username or password."));
    }

    @GetMapping
    SessionResponse session(@AuthenticationPrincipal CurrentUser user) {
        return SessionResponse.of(user);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void signOut(HttpServletRequest request) {
        request.getSession().invalidate();
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    ProblemDetail wrongCredentials(BadCredentialsException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
    ProblemDetail tooManyAttempts(TooManyAttemptsException exception) {
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.TOO_MANY_REQUESTS, "Too many failed attempts. Try again later.");
    }

    private static class TooManyAttemptsException extends RuntimeException {
    }

    record SignInRequest(String username, String password) {

        /**
         * A missing field or an empty password gives 400. The password encoder rejects an empty one without the
         * usual work, so made-up names could otherwise quickly push a blocked one out of {@link SignInAttempts}.
         */
        SignInRequest {
            Objects.requireNonNull(username, "username");
            Objects.requireNonNull(password, "password");
            if (password.isEmpty()) {
                throw new IllegalArgumentException("The password is empty.");
            }
        }

        /** Spring logs request bodies at debug level, so the password is left out. */
        @Override
        public String toString() {
            return "SignInRequest[username=" + username + "]";
        }
    }

    record SessionResponse(User user, boolean passwordChangeRequired, @Nullable Household household) {

        record User(UUID id, String username, String displayName) {
        }

        record Household(UUID id, String name, String baseCurrency, Role role) {
        }

        static SessionResponse of(CurrentUser user) {
            return new SessionResponse(
                    new User(user.id(), user.username(), user.displayName()),
                    user.passwordChangeRequired(),
                    household(user.membership()));
        }

        private static @Nullable Household household(@Nullable Membership membership) {
            return membership == null ? null : new Household(
                    membership.householdId(),
                    membership.householdName(),
                    membership.baseCurrency(),
                    membership.role());
        }
    }
}
