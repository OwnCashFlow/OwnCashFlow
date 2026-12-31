package io.github.owncashflow.household;

import io.github.owncashflow.household.MemberService.IsOwnerException;
import io.github.owncashflow.household.MemberService.MemberNotFoundException;
import io.github.owncashflow.household.MemberService.MemberWithPassword;
import io.github.owncashflow.household.MemberService.UsernameTakenException;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.Role;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The people of a household. The access rules let only the owner change anything here. */
@RestController
@RequestMapping("/api/v1/households/{householdId}/members")
class MemberController {

    private final MemberService memberService;

    MemberController(MemberService memberService) {
        this.memberService = memberService;
    }

    @GetMapping
    List<Member> members(@RequestAttribute Membership household) {
        return memberService.list(household.householdId(), household.role() == Role.OWNER);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    MemberWithPassword addMember(
            @RequestBody AddMemberRequest member,
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        return memberService.add(household.householdId(), user.id(), member.username(), member.displayName());
    }

    @PatchMapping("/{userId}")
    Member changeMember(
            @PathVariable UUID userId,
            @RequestBody ChangeMemberRequest change,
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        return memberService.setActive(household.householdId(), user.id(), userId, change.active());
    }

    @PostMapping("/{userId}/password-reset")
    MemberWithPassword resetPassword(
            @PathVariable UUID userId,
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        return memberService.resetPassword(household.householdId(), user.id(), userId);
    }

    /** For a member who lost the phone and the recovery codes. Members turn it off for themselves at their account. */
    @DeleteMapping("/{userId}/two-factor")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void turnOffMemberTwoFactor(
            @PathVariable UUID userId,
            @AuthenticationPrincipal CurrentUser user,
            @RequestAttribute Membership household) {
        memberService.turnOffTwoFactor(household.householdId(), user.id(), userId);
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.CONFLICT)
    ProblemDetail usernameTaken(UsernameTakenException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT, "This username is already taken. Choose another one.");
        problem.setProperty("code", "username-taken");
        return problem;
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ProblemDetail memberNotFound(MemberNotFoundException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Your household has no such member.");
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.CONFLICT)
    ProblemDetail isOwner(IsOwnerException exception) {
        ProblemDetail problem =
                ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "This can't be done to the owner.");
        problem.setProperty("code", "is-owner");
        return problem;
    }

    record ChangeMemberRequest(Boolean active) {

        ChangeMemberRequest {
            Objects.requireNonNull(active, "active");
        }
    }

    record AddMemberRequest(String username, String displayName) {

        AddMemberRequest {
            Objects.requireNonNull(username, "username");
            Objects.requireNonNull(displayName, "displayName");
        }
    }
}
