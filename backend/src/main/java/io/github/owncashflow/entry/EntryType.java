package io.github.owncashflow.entry;

import io.github.owncashflow.category.CategoryKind;
import java.math.BigDecimal;

/** Amounts are stored above zero for every type. Only this class knows whether they are added or subtracted. */
enum EntryType {

    SPENDING(CategoryKind.SPENDING),

    /** Money back from a spending. It lowers the spendings instead of counting as income. */
    REFUND(CategoryKind.SPENDING),

    INCOME(CategoryKind.INCOME);

    private final CategoryKind kind;

    EntryType(CategoryKind kind) {
        this.kind = kind;
    }

    /** The kind of its categories, and the total it belongs to. */
    CategoryKind kind() {
        return kind;
    }

    /** What an amount adds to the total of its kind. */
    BigDecimal inTotal(BigDecimal amount) {
        return this == REFUND ? amount.negate() : amount;
    }

    /** What an amount adds to the difference, which is income minus spendings. */
    BigDecimal inDifference(BigDecimal amount) {
        return kind == CategoryKind.INCOME ? inTotal(amount) : inTotal(amount).negate();
    }
}
