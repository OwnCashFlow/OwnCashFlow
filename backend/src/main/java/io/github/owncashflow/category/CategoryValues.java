package io.github.owncashflow.category;

import io.github.owncashflow.action.ActionValues;

/** The values of a category at the time of an action. */
public record CategoryValues(CategoryKind kind, String name) implements ActionValues {

    static CategoryValues of(Category category) {
        return new CategoryValues(category.kind(), category.name());
    }
}
