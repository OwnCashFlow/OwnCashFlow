package io.github.owncashflow.household;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.category.StarterCategories;
import io.github.owncashflow.category.StarterCategories.Language;
import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.Role;
import io.github.owncashflow.user.UserRepository;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class HouseholdService {

    private final HouseholdRepository householdRepository;
    private final UserRepository userRepository;
    private final StarterCategories starterCategories;
    private final ActionLogService actionLogService;

    HouseholdService(
            HouseholdRepository householdRepository,
            UserRepository userRepository,
            StarterCategories starterCategories,
            ActionLogService actionLogService) {
        this.householdRepository = householdRepository;
        this.userRepository = userRepository;
        this.starterCategories = starterCategories;
        this.actionLogService = actionLogService;
    }

    /** Creates a household with the user as its owner, and with starter categories in the language. */
    @Transactional
    Membership setUp(UUID userId, String name, String baseCurrency, String ownerDisplayName, Language language) {
        String householdName = Names.checkedHouseholdName(name);
        String displayName = Names.checkedDisplayName(ownerDisplayName, "Your name");
        if (!Currencies.codes().contains(baseCurrency)) {
            throw new InvalidInputException("Choose a currency from the list.");
        }

        UUID householdId = householdRepository.create(householdName, baseCurrency);
        userRepository.changeDisplayName(userId, displayName);
        try {
            householdRepository.addMember(householdId, userId, Role.OWNER);
        } catch (DuplicateKeyException exception) {
            // Another request was faster. The exception undoes the changes above.
            throw new AlreadySetUpException();
        }
        starterCategories.createFor(householdId, language);
        actionLogService.record(householdId, userId, ActionType.HOUSEHOLD_SET_UP, null,
                null, new HouseholdValues(householdName, baseCurrency));
        return new Membership(householdId, householdName, baseCurrency, Role.OWNER, false);
    }

    static class AlreadySetUpException extends RuntimeException {
    }
}
