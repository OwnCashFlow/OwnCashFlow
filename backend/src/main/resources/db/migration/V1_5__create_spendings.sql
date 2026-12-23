CREATE TABLE spending (
    id             UUID PRIMARY KEY DEFAULT uuidv7(),
    household_id   UUID NOT NULL REFERENCES household,
    paid_by        UUID NOT NULL,
    category_id    UUID,
    spent_on       DATE NOT NULL,
    amount         NUMERIC(15, 3) NOT NULL CHECK (amount > 0),
    currency       TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    -- As entered. 1 with TO_BASE if the currency is the base currency.
    exchange_rate  NUMERIC(24, 12) NOT NULL CHECK (exchange_rate > 0),
    -- TO_BASE: 1 unit of the currency costs exchange_rate in the base currency, so multiply.
    -- FROM_BASE: 1 unit of the base currency costs exchange_rate in the currency, so divide.
    rate_direction TEXT NOT NULL CHECK (rate_direction IN ('TO_BASE', 'FROM_BASE')),
    -- The amount in the household's base currency, rounded once when saving.
    base_amount    NUMERIC(15, 3) NOT NULL CHECK (base_amount >= 0),
    note           TEXT CHECK (note <> '' AND length(note) <= 500),
    FOREIGN KEY (household_id, paid_by) REFERENCES household_member (household_id, user_id),
    FOREIGN KEY (household_id, category_id) REFERENCES category (household_id, id),
    CONSTRAINT spending_category_or_note CHECK (category_id IS NOT NULL OR note IS NOT NULL)
);

CREATE INDEX spending_by_date ON spending (household_id, spent_on, id);
