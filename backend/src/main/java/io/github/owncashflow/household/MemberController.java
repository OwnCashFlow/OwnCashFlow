package io.github.owncashflow.household;

import io.github.owncashflow.household.MemberService.AddedMember;
import io.github.owncashflow.household.MemberService.UsernameTakenException;
import io.github.owncashflow.user.CurrentUser;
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

/** The people of the caller's household. The access rules let only the owner change anything here. */
@RestController
@RequestMapping("/api/v1/household/members")
class MemberController {

    private final MemberService memberService;

    MemberController(MemberService memberService) {
        this.memberService = memberService;
    }

    @GetMapping
    List<Member> members(@AuthenticationPrincipal CurrentUser user) {
        return memberService.list(user.membership().householdId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    AddedMember addMember(@RequestBody AddMemberRequest member, @AuthenticationPrincipal CurrentUser user) {
        return memberService.add(user.membership().householdId(), member.username(), member.displayName());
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

    record AddMemberRequest(String username, String displayName) {

        AddMemberRequest {
            Objects.requireNonNull(username, "username");
            Objects.requireNonNull(displayName, "displayName");
        }
    }
}
