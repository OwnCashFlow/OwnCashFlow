INSERT INTO action (household_id, happened_at, actor_id, type)
SELECT household_id, '2026-01-31 23:59:59.123456+00', user_id, 'HOUSEHOLD_SET_UP'
FROM household_member WHERE role = 'OWNER';

-- A deleted entry can only be read here.
INSERT INTO action (household_id, happened_at, actor_id, type, subject_id, old_values)
SELECT household_id, '2026-02-03 08:00:00+00', user_id, 'ENTRY_DELETED', '00000000-0000-7000-8000-000000000002',
       jsonb_build_object('type', 'SPENDING', 'date', '2026-02-02', 'amount', '100.10', 'currency', 'UAH',
           'exchangeRate', '41.5', 'rateDirection', 'FROM_BASE', 'baseAmount', '2.41', 'category', NULL,
           'member', jsonb_build_object('userId', user_id, 'displayName', 'Sam'), 'note', 'Entered twice')
FROM household_member WHERE role = 'OWNER';

UPDATE household_member SET log_notice_confirmed = TRUE WHERE role = 'OWNER';
