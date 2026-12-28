package io.github.owncashflow.input;

/** The rules for the names of households, people and categories. */
public final class Names {

    /** The first three are the same limits as in the tables household, app_user and category. */
    private static final int MAX_HOUSEHOLD_NAME_LENGTH = 100;
    private static final int MAX_DISPLAY_NAME_LENGTH = 50;
    private static final int MAX_CATEGORY_NAME_LENGTH = 50;
    private static final int MAX_SEARCH_TEXT_LENGTH = 100;

    private Names() {
    }

    public static String checkedHouseholdName(String name) {
        return checked(name, "The household name", MAX_HOUSEHOLD_NAME_LENGTH);
    }

    /** The label starts the message about an invalid name. */
    public static String checkedDisplayName(String name, String label) {
        return checked(name, label, MAX_DISPLAY_NAME_LENGTH);
    }

    public static String checkedCategoryName(String name) {
        return checked(name, "The name", MAX_CATEGORY_NAME_LENGTH);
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

    /** Notes on entries follow the same rules, with the limit of the table entry. */
    public static String checkedNote(String note) {
        return checked(note, "The note", 500);
    }

    /** What people search for in the notes. */
    public static String checkedSearchText(String text) {
        return checked(text, "The text to search for", MAX_SEARCH_TEXT_LENGTH);
    }

    /** Line breaks and the like. PostgreSQL can't store some of them, nor halves of surrogate pairs. */
    private static boolean isUnprintable(int character) {
        int type = Character.getType(character);
        return type == Character.CONTROL || type == Character.SURROGATE;
    }
}
