package io.github.owncashflow.household;

import io.github.owncashflow.currency.Currencies;
import io.github.owncashflow.user.CurrentUser.Membership;
import io.github.owncashflow.user.Role;
import io.github.owncashflow.user.UserRepository;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class HouseholdService {

    /** The same limits as in the tables household and app_user. */
    private static final int MAX_NAME_LENGTH = 100;
    private static final int MAX_DISPLAY_NAME_LENGTH = 50;

    private final HouseholdRepository householdRepository;
    private final UserRepository userRepository;

    HouseholdService(HouseholdRepository householdRepository, UserRepository userRepository) {
        this.householdRepository = householdRepository;
        this.userRepository = userRepository;
    }

    /** Creates a household with the user as its owner. */
    @Transactional
    Membership setUp(UUID userId, String name, String baseCurrency, String ownerDisplayName) {
        String householdName = checkedName(name, "The household name", MAX_NAME_LENGTH);
        String displayName = checkedName(ownerDisplayName, "Your name", MAX_DISPLAY_NAME_LENGTH);
        if (!Currencies.codes().contains(baseCurrency)) {
            throw new InvalidSetupException("Choose a currency from the list.");
        }

        UUID householdId = householdRepository.create(householdName, baseCurrency);
        userRepository.changeDisplayName(userId, displayName);
        try {
            householdRepository.addMember(householdId, userId, Role.OWNER);
        } catch (DuplicateKeyException exception) {
            // Another request was faster. The exception undoes the changes above.
            throw new AlreadySetUpException();
        }
        return new Membership(householdId, householdName, baseCurrency, Role.OWNER);
    }

    private static String checkedName(String name, String label, int maxLength) {
        String stripped = name.strip();
        int length = stripped.codePointCount(0, stripped.length());
        if (length == 0 || length > maxLength) {
            throw new InvalidSetupException("%s must have 1 to %d characters.".formatted(label, maxLength));
        }
        if (stripped.codePoints().anyMatch(HouseholdService::isUnprintable)) {
            throw new InvalidSetupException(label + " contains characters that can't be used.");
        }
        return stripped;
    }

    /** Line breaks and the like. PostgreSQL can't store some of them, nor halves of surrogate pairs. */
    private static boolean isUnprintable(int character) {
        int type = Character.getType(character);
        return type == Character.CONTROL || type == Character.SURROGATE;
    }

    /** The message is shown to the person. */
    static class InvalidSetupException extends RuntimeException {

        private InvalidSetupException(String message) {
            super(message);
        }
    }

    static class AlreadySetUpException extends RuntimeException {
    }
}
