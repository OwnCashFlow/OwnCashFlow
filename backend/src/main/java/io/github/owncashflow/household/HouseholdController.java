package io.github.owncashflow.household;

import io.github.owncashflow.category.StarterCategories.Language;
import io.github.owncashflow.household.HouseholdService.AlreadySetUpException;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.Role;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/households")
class HouseholdController {

    private final HouseholdService householdService;

    HouseholdController(HouseholdService householdService) {
        this.householdService = householdService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    HouseholdResponse setUpHousehold(
            @RequestBody SetUpHouseholdRequest setup, @AuthenticationPrincipal CurrentUser user) {
        Membership membership = householdService.setUp(
                user.id(), setup.name(), setup.baseCurrency(), setup.ownerDisplayName(), setup.language());
        return new HouseholdResponse(
                membership.householdId(),
                membership.householdName(),
                membership.baseCurrency(),
                membership.role());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    /** The same answer as from the access rules, which refuse every later attempt. */
    @ExceptionHandler
    @ResponseStatus(HttpStatus.FORBIDDEN)
    ProblemDetail alreadySetUp(AlreadySetUpException exception) {
        ProblemDetail problem =
                ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, "You are not allowed to do this.");
        problem.setProperty("code", "not-allowed");
        return problem;
    }

    /** The language is that of the starter categories. It is not stored. */
    record SetUpHouseholdRequest(String name, String baseCurrency, String ownerDisplayName, Language language) {

        SetUpHouseholdRequest {
            Objects.requireNonNull(name, "name");
            Objects.requireNonNull(baseCurrency, "baseCurrency");
            Objects.requireNonNull(ownerDisplayName, "ownerDisplayName");
            Objects.requireNonNull(language, "language");
        }
    }

    record HouseholdResponse(UUID id, String name, String baseCurrency, Role role) {
    }
}
