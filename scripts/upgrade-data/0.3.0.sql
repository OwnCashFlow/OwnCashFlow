-- Totals: spendings 123456789065.76, income 0.00, difference -123456789065.76

-- Since 0.6.0, the table "spending" and two of its columns have other names, and both tables need a kind or type.
-- These views exist only while this file runs, and let it add the same data there.
SELECT to_regclass('public.entry') IS NOT NULL AS renamed \gset
\if :renamed
CREATE TEMP VIEW category AS SELECT * FROM public.category;
ALTER VIEW category ALTER COLUMN kind SET DEFAULT 'SPENDING';
CREATE TEMP VIEW spending AS
SELECT household_id, member_id AS paid_by, category_id, entry_date AS spent_on, amount, currency, exchange_rate,
       rate_direction, base_amount, note, type
FROM entry;
ALTER VIEW spending ALTER COLUMN type SET DEFAULT 'SPENDING';
\endif

INSERT INTO category (household_id, name, archived)
SELECT household.id, added.name, added.archived
FROM household, (VALUES ('Groceries', FALSE), ('Комуналка', TRUE)) AS added (name, archived);

INSERT INTO spending (household_id, paid_by, category_id, spent_on, amount, currency, exchange_rate, rate_direction,
                      base_amount, note)
SELECT household_member.household_id, household_member.user_id, category.id, added.spent_on, added.amount,
       added.currency, added.exchange_rate, added.rate_direction, added.base_amount, added.note
FROM (VALUES
    -- As floating-point numbers, these two give 0.30000000000000004.
    ('owner', 'Groceries', DATE '2026-01-31', 0.10, 'EUR', 1, 'TO_BASE', 0.10, NULL),
    ('kim', 'Groceries', DATE '2026-02-01', 0.20, 'EUR', 1, 'TO_BASE', 0.20, NULL),
    ('owner', 'Комуналка', DATE '2025-12-31', 19.99, 'EUR', 1, 'TO_BASE', 19.99, 'Gas'),
    -- Large, and with cents.
    ('kim', NULL, DATE '2026-02-01', 123456789012.35, 'EUR', 1, 'TO_BASE', 123456789012.35, 'A very large house'),
    -- A leap day, and characters that are easy to damage.
    ('kim', NULL, DATE '2024-02-29', 1.00, 'EUR', 1, 'TO_BASE', 1.00, E'Ринок «Їжа»\n"100 %" \\ O''Neill 🍎'),
    -- 29.7484...
    ('owner', 'Groceries', DATE '2026-02-01', 1234.56, 'UAH', 41.5, 'FROM_BASE', 29.75, NULL),
    -- 2.3574..., with all decimals a rate can have.
    ('kim', 'Groceries', DATE '2026-02-02', 100.50, 'UAH', 0.023456789012, 'TO_BASE', 2.36, NULL),
    -- Exactly 0.005, which the app rounds up. Other rules give 0.00.
    ('owner', 'Groceries', DATE '2026-02-02', 0.50, 'UAH', 0.01, 'TO_BASE', 0.01, NULL),
    -- Too small for a cent.
    ('owner', NULL, DATE '2026-02-02', 0.01, 'UAH', 41.5, 'FROM_BASE', 0.00, 'Fee')
) AS added (username, category, spent_on, amount, currency, exchange_rate, rate_direction, base_amount, note)
JOIN app_user ON app_user.username = added.username
JOIN household_member ON household_member.user_id = app_user.id
LEFT JOIN category ON category.name = added.category;
