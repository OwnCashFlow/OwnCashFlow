package io.github.owncashflow.account;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.security.PasswordConfiguration;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.user.TemporaryPassword;
import io.github.owncashflow.user.UserRepository;
import io.github.owncashflow.user.UserRepository.Owner;
import java.util.Optional;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.DataSourceTransactionManagerAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.JdbcClientAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.JdbcTemplateAutoConfiguration;
import org.springframework.boot.transaction.autoconfigure.TransactionAutoConfiguration;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Gives an owner who lost the password a new temporary one. For the person who hosts the app, who runs it with
 * Docker Compose. It is a program of its own next to the running app, without web server and migrations.
 */
public final class ResetOwnerPasswordCommand {

    public static final String NAME = "reset-owner-password";

    private ResetOwnerPasswordCommand() {
    }

    /** Takes Spring properties such as --spring.datasource.url=... and returns the exit code. */
    public static int run(String... properties) {
        try (ConfigurableApplicationContext context = new SpringApplicationBuilder(Beans.class)
                .web(WebApplicationType.NONE)
                .bannerMode(Banner.Mode.OFF)
                .logStartupInfo(false)
                // Problems with the database are reported below, without a stack trace.
                .properties("logging.level.com.zaxxer.hikari=off")
                .run(properties)) {
            return resetPassword(context);
        }
    }

    private static int resetPassword(ConfigurableApplicationContext context) {
        UserRepository userRepository = context.getBean(UserRepository.class);
        UserSessions userSessions = context.getBean(UserSessions.class);
        ActionLogService actionLogService = context.getBean(ActionLogService.class);
        String password = TemporaryPassword.generate();
        String passwordHash = context.getBean(PasswordEncoder.class).encode(password);

        Optional<Reset> reset;
        try {
            reset = context.getBean(TransactionTemplate.class).execute(transaction ->
                    userRepository.findOwner().map(owner -> {
                        userRepository.resetPassword(owner.id(), passwordHash);
                        userSessions.endAll(owner.id());
                        // Read again, because the household may have been set up while the reset waited for it.
                        Owner current = userRepository.findOwner().orElseThrow();
                        return new Reset(owner.username(), record(current, actionLogService));
                    }));
        } catch (BadSqlGrammarException exception) {
            // The tables are missing.
            reset = Optional.empty();
        } catch (DataAccessException | TransactionException exception) {
            System.err.println("The password was not reset, because of a problem with the database. Is it running? "
                    // With the type, because the message of an unknown host is only its name.
                    + NestedExceptionUtils.getMostSpecificCause(exception));
            return 1;
        }

        if (reset.isEmpty()) {
            System.err.println("There is no owner yet. Start the app: it creates the owner and logs the password.");
            return 1;
        }
        System.out.printf("""
                The owner has a new temporary password and is signed out everywhere.

                Username: %s
                Temporary password: %s

                It has to be changed at the next sign-in. After too many failed sign-ins, the app may still refuse it:
                then wait up to 15 minutes, or restart the backend with "docker compose restart backend".
                """, reset.get().username(), password);
        if (!reset.get().logComplete()) {
            System.out.println("""

                    The log of actions doesn't show this reset, because the app hasn't been started since its update.""");
        }
        return 0;
    }

    /**
     * Returns false if the reset is missing in the log. Asks for the table first, because a failed statement would
     * undo the reset. Before the household is set up, nothing is missing: its log starts later.
     */
    private static boolean record(Owner owner, ActionLogService actionLogService) {
        if (owner.householdId() == null) {
            return true;
        }
        if (!actionLogService.hasTable()) {
            return false;
        }
        actionLogService.record(
                owner.householdId(), null, ActionType.OWNER_PASSWORD_RESET, owner.id(), null, null);
        return true;
    }

    private record Reset(String username, boolean logComplete) {
    }

    /** Without an annotation of its own, so that the app doesn't find it. */
    @ImportAutoConfiguration({
        DataSourceAutoConfiguration.class,
        DataSourceTransactionManagerAutoConfiguration.class,
        JdbcTemplateAutoConfiguration.class,
        JdbcClientAutoConfiguration.class,
        TransactionAutoConfiguration.class,
        // For the values in the log of actions.
        JacksonAutoConfiguration.class
    })
    @Import({PasswordConfiguration.class, UserRepository.class, UserSessions.class, ActionLogService.class})
    static class Beans {
    }
}
