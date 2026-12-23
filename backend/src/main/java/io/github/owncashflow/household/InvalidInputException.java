package io.github.owncashflow.household;

/** The message is shown to the person. */
public class InvalidInputException extends RuntimeException {

    InvalidInputException(String message) {
        super(message);
    }
}
