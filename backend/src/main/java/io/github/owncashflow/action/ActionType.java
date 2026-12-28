package io.github.owncashflow.action;

/** What the log can contain. The names are stored, so they must not change. */
public enum ActionType {

    ENTRY_ADDED,
    ENTRY_CHANGED,
    ENTRY_DELETED,

    CATEGORY_ADDED,
    CATEGORY_RENAMED,
    CATEGORY_ARCHIVED,
    CATEGORY_RESTORED,

    HOUSEHOLD_SET_UP,
    MEMBER_ADDED,
    MEMBER_DEACTIVATED,
    MEMBER_REACTIVATED,
    MEMBER_PASSWORD_RESET,

    NAME_CHANGED,
    PASSWORD_CHANGED,
    /** By the command on the host, so without an actor. */
    OWNER_PASSWORD_RESET,

    SIGNED_IN,
    SIGNED_OUT
}
