package io.github.owncashflow.user;

import java.util.Locale;
import java.util.regex.Pattern;

/** The rules for the names that people sign in with. */
public final class Username {

    /** The same as in the table app_user. */
    private static final Pattern ALLOWED = Pattern.compile("[a-z0-9][a-z0-9._-]{0,31}");

    private Username() {
    }

    /** Usernames are stored in lower case, but may be entered in any. */
    public static String normalize(String entered) {
        return entered.toLowerCase(Locale.ROOT);
    }

    public static boolean isValid(String normalized) {
        return ALLOWED.matcher(normalized).matches();
    }
}
