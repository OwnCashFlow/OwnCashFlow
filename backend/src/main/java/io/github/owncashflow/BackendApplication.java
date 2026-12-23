package io.github.owncashflow;

import io.github.owncashflow.account.ResetOwnerPasswordCommand;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

/** Excludes Spring's default user, whose generated password would otherwise appear in the log. */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class BackendApplication {

    public static void main(String[] args) {
        if (args.length > 0 && args[0].equals(ResetOwnerPasswordCommand.NAME)) {
            System.exit(ResetOwnerPasswordCommand.run());
        }
        // Otherwise a mistyped command would start the app a second time. Spring's own options start with --.
        if (args.length > 0 && !args[0].startsWith("--")) {
            System.err.printf("Unknown command: %s. Available: %s%n", args[0], ResetOwnerPasswordCommand.NAME);
            System.exit(2);
        }
        SpringApplication.run(BackendApplication.class, args);
    }
}
