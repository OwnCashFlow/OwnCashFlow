package io.github.owncashflow.account;

import io.github.owncashflow.account.PasswordService.PasswordRejectedException;
import io.github.owncashflow.account.PasswordService.SessionEndedException;
import io.github.owncashflow.account.PasswordService.TooManyAttemptsException;
import io.github.owncashflow.household.InvalidInputException;
import io.github.owncashflow.household.Names;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** What people change about their own account. */
@RestController
@RequestMapping("/api/v1/account")
class AccountController {

    private final PasswordService passwordService;
    private final UserRepository userRepository;

    AccountController(PasswordService passwordService, UserRepository userRepository) {
        this.passwordService = passwordService;
        this.userRepository = userRepository;
    }

    @PatchMapping
    AccountResponse changeAccount(
            @RequestBody ChangeAccountRequest change, @AuthenticationPrincipal CurrentUser user) {
        String displayName = Names.checkedDisplayName(change.displayName(), "Your name");
        userRepository.changeDisplayName(user.id(), displayName);
        return new AccountResponse(user.id(), user.username(), displayName);
    }

    /** Spring Session sends the ID of the new session in the X-Auth-Token header. */
    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changePassword(
            @RequestBody ChangePasswordRequest change,
            @AuthenticationPrincipal CurrentUser user,
            HttpServletRequest request) {
        passwordService.change(user, change.currentPassword(), change.newPassword(), request);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail passwordRejected(PasswordRejectedException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
        problem.setProperty("code", exception.code());
        return problem;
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

    record ChangeAccountRequest(String displayName) {

        ChangeAccountRequest {
            Objects.requireNonNull(displayName, "displayName");
        }
    }

    record AccountResponse(UUID id, String username, String displayName) {
    }

    /** The current password may be missing only while a change is required. */
    record ChangePasswordRequest(@Nullable String currentPassword, String newPassword) {

        ChangePasswordRequest {
            Objects.requireNonNull(newPassword, "newPassword");
        }

        /** Spring logs request bodies at debug level, so the passwords are left out. */
        @Override
        public String toString() {
            return "ChangePasswordRequest[]";
        }
    }
}
