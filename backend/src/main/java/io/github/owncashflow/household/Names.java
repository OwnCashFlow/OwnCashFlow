package io.github.owncashflow.household;

/** The rules for the names of households and people. */
public final class Names {

    /** The same limits as in the tables household and app_user. */
    private static final int MAX_HOUSEHOLD_NAME_LENGTH = 100;
    private static final int MAX_DISPLAY_NAME_LENGTH = 50;

    private Names() {
    }

    static String checkedHouseholdName(String name) {
        return checked(name, "The household name", MAX_HOUSEHOLD_NAME_LENGTH);
    }

    /** The label starts the message about an invalid name. */
    public static String checkedDisplayName(String name, String label) {
        return checked(name, label, MAX_DISPLAY_NAME_LENGTH);
    }

    private static String checked(String name, String label, int maxLength) {
        String stripped = name.strip();
        int length = stripped.codePointCount(0, stripped.length());
        if (length == 0 || length > maxLength) {
            throw new InvalidInputException("%s must have 1 to %d characters.".formatted(label, maxLength));
        }
        if (stripped.codePoints().anyMatch(Names::isUnprintable)) {
            throw new InvalidInputException(label + " contains characters that can't be used.");
        }
        return stripped;
    }

    /** Line breaks and the like. PostgreSQL can't store some of them, nor halves of surrogate pairs. */
    private static boolean isUnprintable(int character) {
        int type = Character.getType(character);
        return type == Character.CONTROL || type == Character.SURROGATE;
    }
}
