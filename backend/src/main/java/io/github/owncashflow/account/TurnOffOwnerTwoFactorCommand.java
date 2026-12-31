package io.github.owncashflow.account;

import io.github.owncashflow.account.OwnerCommand.NotUpdatedException;
import io.github.owncashflow.account.OwnerCommand.Result;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.twofactor.TwoFactorRepository;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.Owner;
import org.springframework.context.ApplicationContext;

/** Lets an owner who lost the phone and the recovery codes sign in with only the password. */
public final class TurnOffOwnerTwoFactorCommand {

    public static final String NAME = "turn-off-owner-two-factor";

    private TurnOffOwnerTwoFactorCommand() {
    }

    /** Takes Spring properties such as --spring.datasource.url=... and returns the exit code. */
    public static int run(String... properties) {
        return OwnerCommand.run(ActionType.OWNER_TWO_FACTOR_TURNED_OFF, "Two-factor sign-in was not turned off",
                TurnOffOwnerTwoFactorCommand::turnOff, properties);
    }

    private static Result turnOff(ApplicationContext context, Owner owner) {
        TwoFactorRepository twoFactorRepository = context.getBean(TwoFactorRepository.class);
        if (!twoFactorRepository.hasTable()) {
            throw new NotUpdatedException();
        }
        // Makes a sign-in at the same moment wait or finish first, so that its session is ended too.
        context.getBean(UserRepository.class).lockPassword(owner.id());
        boolean wasOn = twoFactorRepository.delete(owner.id());
        return new Result("""
                Two-factor sign-in %s for the owner, who is signed out everywhere.

                Username: %s

                The password stays the same and is enough to sign in. After too many failed sign-ins, the app may still
                refuse it: then wait up to 15 minutes, or restart the backend with "docker compose restart backend".
                That also ends a block after too many wrong codes.
                """.formatted(wasOn ? "is now off" : "was already off", owner.username()), wasOn);
    }
}
