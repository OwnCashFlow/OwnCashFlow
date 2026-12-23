package io.github.owncashflow.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Creates the owner's account when the app starts without any users. */
@Component
class FirstOwner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(FirstOwner.class);

    private static final String USERNAME = "owner";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    FirstOwner(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /** The transaction ends after logging, so an interrupted start can't leave an owner with an unknown password. */
    @Override
    @Transactional
    public void run(ApplicationArguments arguments) {
        if (userRepository.hasUsers()) {
            return;
        }
        String password = TemporaryPassword.generate();
        userRepository.create(USERNAME, "Owner", passwordEncoder.encode(password));
        // The only password that is ever logged. It has to be changed at the first sign-in.
        log.info("Created the first account. Username: {} Temporary password: {}", USERNAME, password);
    }
}
