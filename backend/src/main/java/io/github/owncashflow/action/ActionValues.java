package io.github.owncashflow.action;

/**
 * Marks the types whose values the log keeps, as JSON and for good. Their fields can be added to, but not renamed or
 * removed, because old actions stay as they are. They must never contain a password or its hash.
 */
public interface ActionValues {
}
