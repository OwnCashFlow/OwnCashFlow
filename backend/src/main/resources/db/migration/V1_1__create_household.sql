CREATE TABLE household (
    id            UUID PRIMARY KEY DEFAULT uuidv7(),
    name          TEXT NOT NULL CHECK (name <> '' AND length(name) <= 100),
    base_currency TEXT NOT NULL CHECK (base_currency ~ '^[A-Z]{3}$')
);
