package io.github.owncashflow.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.source.InvalidConfigurationPropertyValueException;
import org.springframework.stereotype.Component;

/**
 * How many characters a password needs at least when someone chooses it. Whoever runs a test server can lower it with
 * MIN_PASSWORD_LENGTH.
 */
@Component
public class MinPasswordLength {

    private static final Logger log = LoggerFactory.getLogger(MinPasswordLength.class);

    private static final String SETTING = "MIN_PASSWORD_LENGTH";
    private static final int RECOMMENDED = 12;
    /** Below the 72 bytes of bcrypt, so that some passwords are always allowed. */
    private static final int HIGHEST = 64;

    private final int characters;

    MinPasswordLength(@Value("${" + SETTING + ":" + RECOMMENDED + "}") String setting) {
        this.characters = parse(setting);
        if (characters < RECOMMENDED) {
            log.warn("{} is {}, so people can choose passwords that are easy to guess. Use less than {} only on a test"
                    + " server.", SETTING, characters, RECOMMENDED);
        }
    }

    public int characters() {
        return characters;
    }

    private static int parse(String setting) {
        // Two digits at most, so the number always fits.
        int number = setting.matches("[0-9]{1,2}") ? Integer.parseInt(setting) : 0;
        if (number < 1 || number > HIGHEST) {
            // Spring Boot reports this one without a stack trace.
            throw new InvalidConfigurationPropertyValueException(
                    SETTING, setting, "It must be a whole number from 1 to " + HIGHEST + ".");
        }
        return number;
    }
}
