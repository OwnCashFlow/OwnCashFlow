-- Totals: spendings 123456789060.21, income 2548.24, difference -123456786511.97

INSERT INTO category (household_id, kind, name)
SELECT id, 'INCOME', 'Зарплата' FROM household;

INSERT INTO entry (household_id, member_id, category_id, type, entry_date, amount, currency, exchange_rate,
                   rate_direction, base_amount, note)
SELECT household_member.household_id, household_member.user_id, category.id, added.type, added.entry_date,
       added.amount, added.currency, added.exchange_rate, added.rate_direction, added.base_amount, added.note
FROM (VALUES
    ('owner', 'Зарплата', 'INCOME', DATE '2026-02-28', 2500.05, 'EUR', 1, 'TO_BASE', 2500.05, NULL),
    -- 48.1927...
    ('kim', NULL, 'INCOME', DATE '2026-03-01', 2000.00, 'UAH', 41.5, 'FROM_BASE', 48.19, 'Sold a bicycle'),
    ('kim', 'Groceries', 'REFUND', DATE '2026-03-01', 5.55, 'EUR', 1, 'TO_BASE', 5.55, 'Returned')
) AS added (username, category, type, entry_date, amount, currency, exchange_rate, rate_direction, base_amount, note)
JOIN app_user ON app_user.username = added.username
JOIN household_member ON household_member.user_id = app_user.id
LEFT JOIN category ON category.name = added.category;
