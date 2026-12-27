package io.github.owncashflow.category;

/** Which entries a category is for. It never changes, because entries would no longer fit their category. */
public enum CategoryKind {

    /** Also for refunds, which lower the spendings of their category. */
    SPENDING,

    INCOME
}
