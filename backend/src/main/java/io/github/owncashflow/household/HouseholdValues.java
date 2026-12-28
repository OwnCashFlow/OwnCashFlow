package io.github.owncashflow.household;

import io.github.owncashflow.action.ActionValues;

/** What the log keeps of a household at the time of an action. */
public record HouseholdValues(String name, String baseCurrency) implements ActionValues {
}
