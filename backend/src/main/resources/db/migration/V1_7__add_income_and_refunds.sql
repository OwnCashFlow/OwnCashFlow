ALTER TABLE category ADD COLUMN kind TEXT NOT NULL DEFAULT 'SPENDING' CHECK (kind IN ('SPENDING', 'INCOME'));
ALTER TABLE category ALTER COLUMN kind DROP DEFAULT;
ALTER TABLE category ADD UNIQUE (household_id, kind, id);
DROP INDEX category_name;
CREATE UNIQUE INDEX category_name ON category (household_id, kind, lower(name));

ALTER TABLE entry ADD COLUMN type TEXT NOT NULL DEFAULT 'SPENDING' CHECK (type IN ('SPENDING', 'REFUND', 'INCOME'));
ALTER TABLE entry ALTER COLUMN type DROP DEFAULT;
-- Which categories the entry can have. A refund belongs to the spendings.
ALTER TABLE entry ADD COLUMN kind TEXT NOT NULL
    GENERATED ALWAYS AS (CASE type WHEN 'INCOME' THEN 'INCOME' ELSE 'SPENDING' END) STORED;
ALTER TABLE entry DROP CONSTRAINT spending_household_id_category_id_fkey;
ALTER TABLE entry ADD FOREIGN KEY (household_id, kind, category_id) REFERENCES category (household_id, kind, id);
ALTER TABLE category DROP CONSTRAINT category_household_id_id_key;

INSERT INTO category (household_id, kind, name)
SELECT household.id, 'INCOME', starter.name
FROM household
JOIN (VALUES (FALSE, 'Benefits'), (FALSE, 'Gifts'), (FALSE, 'Interest'),
             (FALSE, 'Salary'), (FALSE, 'Sales'), (FALSE, 'Side job'),
             (TRUE, 'Соціальні виплати'), (TRUE, 'Подарунки'), (TRUE, 'Відсотки'),
             (TRUE, 'Зарплата'), (TRUE, 'Продаж речей'), (TRUE, 'Підробіток')) AS starter (is_ukrainian, name)
  ON starter.is_ukrainian = EXISTS (
      SELECT 1 FROM category WHERE category.household_id = household.id AND category.name ~ '[А-Яа-яІіЇїЄєҐґ]');
