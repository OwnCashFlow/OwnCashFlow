package io.github.owncashflow.account;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.input.Names;
import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.MemberValues;
import io.github.owncashflow.user.UserRepository;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AccountService {

    private final UserRepository userRepository;
    private final ActionLogService actionLogService;

    AccountService(UserRepository userRepository, ActionLogService actionLogService) {
        this.userRepository = userRepository;
        this.actionLogService = actionLogService;
    }

    /** Returns the name as it is stored. Only a real change is recorded. */
    @Transactional
    String changeDisplayName(CurrentUser user, String displayName) {
        String newName = Names.checkedDisplayName(displayName, "Your name");
        // Not taken from the request's user: another request may have changed the name since.
        String oldName = userRepository.lockDisplayName(user.id());
        if (!newName.equals(oldName)) {
            userRepository.changeDisplayName(user.id(), newName);
            // The access rules let only members of a household change their name here.
            Membership household = Objects.requireNonNull(user.membership());
            actionLogService.record(household.householdId(), user.id(), ActionType.NAME_CHANGED, user.id(),
                    new MemberValues(user.username(), oldName), new MemberValues(user.username(), newName));
        }
        return newName;
    }
}
