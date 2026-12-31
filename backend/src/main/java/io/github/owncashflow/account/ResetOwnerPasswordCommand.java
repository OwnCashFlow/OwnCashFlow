package io.github.owncashflow.account;

import io.github.owncashflow.account.OwnerCommand.Result;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.user.TemporaryPassword;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.Owner;
import org.springframework.context.ApplicationContext;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Gives an owner who lost the password a new temporary one. */
public final class ResetOwnerPasswordCommand {

    public static final String NAME = "reset-owner-password";

    private ResetOwnerPasswordCommand() {
    }

    /** Takes Spring properties such as --spring.datasource.url=... and returns the exit code. */
    public static int run(String... properties) {
        return OwnerCommand.run(ActionType.OWNER_PASSWORD_RESET, "The password was not reset",
                ResetOwnerPasswordCommand::resetPassword, properties);
    }

    private static Result resetPassword(ApplicationContext context, Owner owner) {
        String password = TemporaryPassword.generate();
        context.getBean(UserRepository.class)
                .resetPassword(owner.id(), context.getBean(PasswordEncoder.class).encode(password));
        return new Result("""
                The owner has a new temporary password and is signed out everywhere.

                Username: %s
                Temporary password: %s

                It has to be changed at the next sign-in. After too many failed sign-ins, the app may still refuse it:
                then wait up to 15 minutes, or restart the backend with "docker compose restart backend".

                Two-factor sign-in stays on if it was on. A block after too many wrong codes also ends when you restart
                the backend. If the phone and the recovery codes are lost, turn two-factor sign-in off with
                "docker compose run --rm backend %s".
                """.formatted(owner.username(), password, TurnOffOwnerTwoFactorCommand.NAME), true);
    }
}
