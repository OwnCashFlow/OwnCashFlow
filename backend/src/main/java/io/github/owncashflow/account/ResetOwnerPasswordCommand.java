package io.github.owncashflow.account;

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
        String password = TemporaryPassword.generate();
        String passwordHash = context.getBean(PasswordEncoder.class).encode(password);

        Optional<Owner> owner;
        try {
            owner = context.getBean(TransactionTemplate.class).execute(transaction -> {
                Optional<Owner> found = userRepository.findOwner();
                found.ifPresent(user -> {
                    userRepository.resetPassword(user.id(), passwordHash);
                    userSessions.endAll(user.id());
                });
                return found;
            });
        } catch (BadSqlGrammarException exception) {
            // The tables are missing.
            owner = Optional.empty();
        } catch (DataAccessException | TransactionException exception) {
            System.err.println("The password was not reset, because of a problem with the database. Is it running? "
                    // With the type, because the message of an unknown host is only its name.
                    + NestedExceptionUtils.getMostSpecificCause(exception));
            return 1;
        }

        if (owner.isEmpty()) {
            System.err.println("There is no owner yet. Start the app: it creates the owner and logs the password.");
            return 1;
        }
        System.out.printf("""
                The owner has a new temporary password and is signed out everywhere.

                Username: %s
                Temporary password: %s

                It has to be changed at the next sign-in. After too many failed sign-ins, the app may still refuse it:
                then wait up to 15 minutes, or restart the backend with "docker compose restart backend".
                """, owner.get().username(), password);
        return 0;
    }

    /** Without an annotation of its own, so that the app doesn't find it. */
    @ImportAutoConfiguration({
        DataSourceAutoConfiguration.class,
        DataSourceTransactionManagerAutoConfiguration.class,
        JdbcTemplateAutoConfiguration.class,
        JdbcClientAutoConfiguration.class,
        TransactionAutoConfiguration.class
    })
    @Import({PasswordConfiguration.class, UserRepository.class, UserSessions.class})
    static class Beans {
    }
}
