CREATE TABLE category (
    id           UUID PRIMARY KEY DEFAULT uuidv7(),
    household_id UUID NOT NULL REFERENCES household,
    name         TEXT NOT NULL CHECK (name <> '' AND length(name) <= 50),
    archived     BOOLEAN NOT NULL DEFAULT FALSE,
    -- Lets a spending refer to a category together with its household.
    UNIQUE (household_id, id)
);

CREATE UNIQUE INDEX category_name ON category (household_id, lower(name));

INSERT INTO category (household_id, name)
SELECT household.id, starter.name
FROM household
CROSS JOIN (VALUES ('Clothing'), ('Eating out'), ('Education'), ('Entertainment'), ('Gifts'), ('Groceries'),
                   ('Health'), ('Household'), ('Housing'), ('Pets'), ('Transport'), ('Travel')) AS starter (name);
