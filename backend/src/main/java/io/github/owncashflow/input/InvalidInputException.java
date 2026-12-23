package io.github.owncashflow.input;

/** The message is shown to the person. */
public class InvalidInputException extends RuntimeException {

    public InvalidInputException(String message) {
        super(message);
    }
}
