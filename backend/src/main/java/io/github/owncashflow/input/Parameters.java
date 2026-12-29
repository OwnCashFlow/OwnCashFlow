package io.github.owncashflow.input;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Arrays;

/** Checks the parameters in the address of a request. */
public final class Parameters {

    private Parameters() {
    }

    /** Spring treats them as missing, so an empty filter would return everything. */
    public static void refuseEmpty(HttpServletRequest request) {
        if (request.getParameterMap().values().stream().flatMap(Arrays::stream).anyMatch(String::isBlank)) {
            throw new InvalidInputException("A parameter must not be empty. Leave it out instead.");
        }
    }
}
