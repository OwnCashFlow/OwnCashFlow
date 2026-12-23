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
    private final String hashForUnknownUsers;

    SessionController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.hashForUnknownUsers = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @PostMapping
    SessionResponse signIn(@RequestBody SignInRequest signIn, HttpServletRequest request) {
        CurrentUser user = authenticate(signIn);

        // Never continues an existing session, whose ID someone else may know.
        HttpSession existing = request.getSession(false);
        if (existing != null) {
            existing.invalidate();
        }
        SessionUser.store(user.id(), request.getSession());
        return SessionResponse.of(user);
    }

    /** Checks a password in every case, so that the time taken doesn't reveal which usernames exist. */
    private CurrentUser authenticate(SignInRequest signIn) {
        Optional<Credentials> credentials =
                userRepository.findCredentials(signIn.username().toLowerCase(Locale.ROOT));
        String hash = credentials.map(Credentials::passwordHash).orElse(hashForUnknownUsers);
        boolean passwordMatches = passwordEncoder.matches(signIn.password(), hash);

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

    record SignInRequest(String username, String password) {

        /** A missing field gives 400. */
        SignInRequest {
            Objects.requireNonNull(username, "username");
            Objects.requireNonNull(password, "password");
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
