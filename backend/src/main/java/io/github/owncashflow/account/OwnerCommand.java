package io.github.owncashflow.account;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.security.PasswordConfiguration;
import io.github.owncashflow.session.UserSessions;
import io.github.owncashflow.twofactor.TwoFactorRepository;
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
import org.springframework.context.ApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Helps an owner who can't sign in any more, with nobody in the app to do it. For the person who hosts the app, who
 * runs it with Docker Compose. It is a program of its own next to the running app, without web server and migrations.
 */
final class OwnerCommand {

    private OwnerCommand() {
    }

    /**
     * Makes the change in a transaction, ends all sessions of the owner and records the action. Takes Spring
     * properties such as --spring.datasource.url=... and returns the exit code. The failure is the start of the
     * message for problems with the database, such as "The password was not reset".
     */
    static int run(ActionType type, String failure, Change change, String... properties) {
        try (ConfigurableApplicationContext context = new SpringApplicationBuilder(Beans.class)
                .web(WebApplicationType.NONE)
                .bannerMode(Banner.Mode.OFF)
                .logStartupInfo(false)
                // Problems with the database are reported below, without a stack trace.
                .properties("logging.level.com.zaxxer.hikari=off")
                .run(properties)) {
            return run(context, type, failure, change);
        }
    }

    private static int run(ConfigurableApplicationContext context, ActionType type, String failure, Change change) {
        UserRepository userRepository = context.getBean(UserRepository.class);
        UserSessions userSessions = context.getBean(UserSessions.class);
        ActionLogService actionLogService = context.getBean(ActionLogService.class);

        Optional<Done> done;
        try {
            done = context.getBean(TransactionTemplate.class).execute(transaction ->
                    userRepository.findOwner().map(owner -> {
                        Result result = change.make(context, owner);
                        userSessions.endAll(owner.id());
                        // Read again, because the household may have been set up while the change waited for it.
                        Owner current = userRepository.findOwner().orElseThrow();
                        return new Done(result.message(),
                                !result.changed() || record(current, type, actionLogService));
                    }));
        } catch (NotUpdatedException exception) {
            System.err.println(failure + ", because the database has not been updated yet. "
                    + "Start the app first: it updates the database.");
            return 1;
        } catch (BadSqlGrammarException exception) {
            // The tables are missing.
            done = Optional.empty();
        } catch (DataAccessException | TransactionException exception) {
            System.err.println(failure + ", because of a problem with the database. Is it running? "
                    // With the type, because the message of an unknown host is only its name.
                    + NestedExceptionUtils.getMostSpecificCause(exception));
            return 1;
        }

        if (done.isEmpty()) {
            System.err.println("There is no owner yet. Start the app: it creates the owner and logs the password.");
            return 1;
        }
        System.out.print(done.get().message());
        if (!done.get().logComplete()) {
            System.out.println("""

                    The log of actions doesn't show this, because the app hasn't been started since its update.""");
        }
        return 0;
    }

    /**
     * Returns false if the action is missing in the log. Asks for the table first, because a failed statement would
     * undo the change. Before the household is set up, nothing is missing: its log starts later.
     */
    private static boolean record(Owner owner, ActionType type, ActionLogService actionLogService) {
        if (owner.householdId() == null) {
            return true;
        }
        if (!actionLogService.hasTable()) {
            return false;
        }
        actionLogService.record(owner.householdId(), null, type, owner.id(), null, null);
        return true;
    }

    interface Change {

        Result make(ApplicationContext context, Owner owner);
    }

    /** The message is printed once the change is saved. Without a change, nothing is recorded. */
    record Result(String message, boolean changed) {

        /** Keeps a password out of logs. */
        @Override
        public String toString() {
            return "Result[changed=" + changed + "]";
        }
    }

    /** The command came with an update, and the app hasn't been started since, so a table is missing. */
    static class NotUpdatedException extends RuntimeException {
    }

    private record Done(String message, boolean logComplete) {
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
    @Import({
        PasswordConfiguration.class, UserRepository.class, UserSessions.class, TwoFactorRepository.class,
        ActionLogService.class
    })
    static class Beans {
    }
}
