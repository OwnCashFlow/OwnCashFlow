package io.github.owncashflow.household;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import io.github.owncashflow.session.PasswordAttempts;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.user.MemberValues;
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
    private final TwoFactorRepository twoFactorRepository;
    private final UserSessions userSessions;
    private final PasswordAttempts signInAttempts;
    private final PasswordAttempts codeAttempts;
    private final PasswordEncoder passwordEncoder;
    private final ActionLogService actionLogService;

    MemberService(
            HouseholdRepository householdRepository,
            UserRepository userRepository,
            TwoFactorRepository twoFactorRepository,
            UserSessions userSessions,
            PasswordAttempts signInAttempts,
            PasswordAttempts codeAttempts,
            PasswordEncoder passwordEncoder,
            ActionLogService actionLogService) {
        this.householdRepository = householdRepository;
        this.userRepository = userRepository;
        this.twoFactorRepository = twoFactorRepository;
        this.userSessions = userSessions;
        this.signInAttempts = signInAttempts;
        this.codeAttempts = codeAttempts;
        this.passwordEncoder = passwordEncoder;
        this.actionLogService = actionLogService;
    }

    /** The owner comes first, then the others by name. Only the owner learns who uses two-factor sign-in. */
    List<Member> list(UUID householdId, boolean forOwner) {
        return householdRepository.findMembers(householdId, forOwner);
    }

    /** Creates an account in the household, with a password that has to be changed at the first sign-in. */
    @Transactional
    MemberWithPassword add(UUID householdId, UUID actorId, String username, String displayName) {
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
        Member added = new Member(userId, checkedUsername, checkedDisplayName, Role.MEMBER, true, false);
        record(householdId, actorId, ActionType.MEMBER_ADDED, added);
        return new MemberWithPassword(added, password);
    }

    /** Replaces a lost password with one that has to be changed at the next sign-in, and ends all sessions. */
    @Transactional
    MemberWithPassword resetPassword(UUID householdId, UUID actorId, UUID userId) {
        Member member = findManageable(householdId, userId);
        String password = TemporaryPassword.generate();
        userRepository.resetPassword(userId, passwordEncoder.encode(password));
        userSessions.endAll(userId);
        // Someone who forgot the password has probably tried too often.
        signInAttempts.forget(member.username());
        // Two-factor sign-in stays on, but whoever tried the wrong codes no longer knows the password.
        codeAttempts.forget(member.username());
        record(householdId, actorId, ActionType.MEMBER_PASSWORD_RESET, member);
        return new MemberWithPassword(member, password);
    }

    /**
     * The password is then enough to sign in. Also ends all sessions, even if it was already off, because the lost
     * phone may still be signed in. Only a real change is recorded.
     */
    @Transactional
    void turnOffTwoFactor(UUID householdId, UUID actorId, UUID userId) {
        Member member = findManageable(householdId, userId);
        boolean wasOn = twoFactorRepository.delete(userId);
        userSessions.endAll(userId);
        codeAttempts.forget(member.username());
        if (wasOn) {
            record(householdId, actorId, ActionType.MEMBER_TWO_FACTOR_TURNED_OFF, member);
        }
    }

    /** Deactivating also ends all sessions. The password stays the same. Only a real change is recorded. */
    @Transactional
    Member setActive(UUID householdId, UUID actorId, UUID userId, boolean active) {
        Member member = findManageable(householdId, userId);
        userRepository.setActive(userId, active);
        if (!active) {
            userSessions.endAll(userId);
        }
        if (active != member.active()) {
            record(householdId, actorId,
                    active ? ActionType.MEMBER_REACTIVATED : ActionType.MEMBER_DEACTIVATED, member);
        }
        return new Member(userId, member.username(), member.displayName(), member.role(), active,
                member.twoFactorEnabled());
    }

    private void record(UUID householdId, UUID actorId, ActionType type, Member member) {
        actionLogService.record(householdId, actorId, type, member.userId(),
                null, new MemberValues(member.username(), member.displayName()));
    }

    private Member findManageable(UUID householdId, UUID userId) {
        Member member = householdRepository.findLockedMember(householdId, userId)
                .orElseThrow(MemberNotFoundException::new);
        if (member.role() == Role.OWNER) {
            throw new IsOwnerException();
        }
        return member;
    }

    record MemberWithPassword(Member member, String temporaryPassword) {

        /** Keeps the password out of logs. */
        @Override
        public String toString() {
            return "MemberWithPassword[member=" + member + "]";
        }
    }

    /** Usernames are unique on the whole instance, so the account may belong to another household. */
    static class UsernameTakenException extends RuntimeException {
    }

    /** Also for members of other households, so that nobody learns that they exist. */
    static class MemberNotFoundException extends RuntimeException {
    }

    /** The owner would be locked out, with nobody left to undo it. */
    static class IsOwnerException extends RuntimeException {
    }
}
