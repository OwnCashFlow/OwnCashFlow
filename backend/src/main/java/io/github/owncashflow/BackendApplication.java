package io.github.owncashflow;

import io.github.owncashflow.account.ResetOwnerPasswordCommand;
import io.github.owncashflow.account.TurnOffOwnerTwoFactorCommand;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.IntSupplier;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

/** Excludes Spring's default user, whose generated password would otherwise appear in the log. */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class BackendApplication {

    /** For the person who hosts the app. Each returns the exit code. */
    private static final Map<String, IntSupplier> COMMANDS = new TreeMap<>(Map.of(
            ResetOwnerPasswordCommand.NAME, ResetOwnerPasswordCommand::run,
            TurnOffOwnerTwoFactorCommand.NAME, TurnOffOwnerTwoFactorCommand::run));

    public static void main(String[] args) {
        if (args.length > 0 && COMMANDS.containsKey(args[0])) {
            System.exit(COMMANDS.get(args[0]).getAsInt());
        }
        // Otherwise a mistyped command would start the app a second time. Spring's own options start with --.
        if (args.length > 0 && !args[0].startsWith("--")) {
            System.err.printf("Unknown command: %s. Available: %s%n", args[0],
                    String.join(", ", COMMANDS.keySet()));
            System.exit(2);
        }
        SpringApplication.run(BackendApplication.class, args);
    }
}
