package io.github.owncashflow.user;

import io.github.owncashflow.action.ActionValues;

/** What the log keeps of a person at the time of an action. */
public record MemberValues(String username, String displayName) implements ActionValues {
}
