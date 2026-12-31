package io.github.owncashflow.action;

/** What the log can contain. The names are stored, so they must not change. The kind isn't stored. */
public enum ActionType {

    ENTRY_ADDED(ActionKind.ENTRIES_ADDED),
    ENTRY_CHANGED(ActionKind.ENTRIES_CHANGED),
    ENTRY_DELETED(ActionKind.ENTRIES_DELETED),

    CATEGORY_ADDED(ActionKind.CATEGORIES),
    CATEGORY_RENAMED(ActionKind.CATEGORIES),
    CATEGORY_ARCHIVED(ActionKind.CATEGORIES),
    CATEGORY_RESTORED(ActionKind.CATEGORIES),

    HOUSEHOLD_SET_UP(ActionKind.HOUSEHOLD),
    MEMBER_ADDED(ActionKind.HOUSEHOLD),
    MEMBER_DEACTIVATED(ActionKind.HOUSEHOLD),
    MEMBER_REACTIVATED(ActionKind.HOUSEHOLD),
    MEMBER_PASSWORD_RESET(ActionKind.HOUSEHOLD),
    /** By the owner. TWO_FACTOR_TURNED_OFF is by the person. */
    MEMBER_TWO_FACTOR_TURNED_OFF(ActionKind.HOUSEHOLD),
    /** With the setting on the host, so without an actor. */
    LOG_TURNED_ON(ActionKind.HOUSEHOLD),
    LOG_TURNED_OFF(ActionKind.HOUSEHOLD),
    /** By deploy/backup.sh on the host, so without an actor. */
    BACKUP_RESTORED(ActionKind.HOUSEHOLD),

    NAME_CHANGED(ActionKind.ACCOUNTS),
    PASSWORD_CHANGED(ActionKind.ACCOUNTS),
    /** By the commands on the host, so without an actor. */
    OWNER_PASSWORD_RESET(ActionKind.ACCOUNTS),
    OWNER_TWO_FACTOR_TURNED_OFF(ActionKind.ACCOUNTS),
    TWO_FACTOR_TURNED_ON(ActionKind.ACCOUNTS),
    TWO_FACTOR_TURNED_OFF(ActionKind.ACCOUNTS),
    RECOVERY_CODES_REPLACED(ActionKind.ACCOUNTS),

    SIGNED_IN(ActionKind.SIGN_INS),
    /** Instead of SIGNED_IN, so that people notice when someone else uses their recovery codes. */
    SIGNED_IN_WITH_RECOVERY_CODE(ActionKind.SIGN_INS),
    SIGNED_OUT(ActionKind.SIGN_INS);

    private final ActionKind kind;

    ActionType(ActionKind kind) {
        this.kind = kind;
    }

    public ActionKind kind() {
        return kind;
    }
}
