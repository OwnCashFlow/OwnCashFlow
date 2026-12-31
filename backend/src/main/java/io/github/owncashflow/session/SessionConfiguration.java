package io.github.owncashflow.session;

import java.time.Duration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration
class SessionConfiguration {

    /** Counts failed sign-ins only. Wrong passwords of people who are signed in are counted separately. */
    @Bean
    PasswordAttempts signInAttempts() {
        return new PasswordAttempts();
    }

    /**
     * Counts wrong codes of the second step by username, wherever they are entered. The period is long, because a
     * code has only 6 digits.
     */
    @Bean
    PasswordAttempts codeAttempts() {
        return new PasswordAttempts(Duration.ofHours(24));
    }

    /**
     * Lets Spring Session, which looks for this name, store a session in the caller's transaction instead of its
     * own. Together with the flush mode in application.yaml, a new session is stored while its user is locked.
     */
    @Bean
    TransactionOperations springSessionTransactionOperations(PlatformTransactionManager transactionManager) {
        return new TransactionTemplate(transactionManager);
    }
}
