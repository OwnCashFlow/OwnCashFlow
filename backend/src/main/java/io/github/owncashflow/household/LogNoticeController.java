package io.github.owncashflow.household;

import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Every member is told once that the owner sees the log of actions. The session says whether that is still to do. */
@RestController
@RequestMapping("/api/v1/households/{householdId}/log-notice")
class LogNoticeController {

    private final HouseholdRepository householdRepository;

    LogNoticeController(HouseholdRepository householdRepository) {
        this.householdRepository = householdRepository;
    }

    /** Only for the caller. Can be repeated, and isn't recorded in the log. */
    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void confirmLogNotice(@AuthenticationPrincipal CurrentUser user, @RequestAttribute Membership household) {
        householdRepository.confirmLogNotice(household.householdId(), user.id());
    }
}
