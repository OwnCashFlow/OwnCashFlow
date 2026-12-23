package io.github.owncashflow.household;

import io.github.owncashflow.user.Role;
import io.github.owncashflow.user.TemporaryPassword;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.Username;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class MemberService {

    private final HouseholdRepository householdRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    MemberService(
            HouseholdRepository householdRepository, UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.householdRepository = householdRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /** The owner comes first, then the others by name. */
    List<Member> list(UUID householdId) {
        return householdRepository.findMembers(householdId);
    }

    /** Creates an account in the household, with a password that has to be changed at the first sign-in. */
    @Transactional
    AddedMember add(UUID householdId, String username, String displayName) {
        String checkedUsername = Username.normalize(username.strip());
        if (!Username.isValid(checkedUsername)) {
            throw new InvalidInputException("The username must have 1 to 32 characters: letters from a to z, digits, "
                    + "dots, hyphens and underscores. It must start with a letter or digit.");
        }
        String checkedDisplayName = Names.checkedDisplayName(displayName, "The name");

        String password = TemporaryPassword.generate();
        UUID userId;
        try {
            userId = userRepository.create(checkedUsername, checkedDisplayName, passwordEncoder.encode(password));
        } catch (DuplicateKeyException exception) {
            throw new UsernameTakenException();
        }
        householdRepository.addMember(householdId, userId, Role.MEMBER);
        return new AddedMember(
                new Member(userId, checkedUsername, checkedDisplayName, Role.MEMBER, true), password);
    }

    record AddedMember(Member member, String temporaryPassword) {

        /** Keeps the password out of logs. */
        @Override
        public String toString() {
            return "AddedMember[member=" + member + "]";
        }
    }

    /** Usernames are unique on the whole instance, so the account may belong to another household. */
    static class UsernameTakenException extends RuntimeException {
    }
}
