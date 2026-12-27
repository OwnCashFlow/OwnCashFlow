ALTER TABLE spending RENAME TO entry;
ALTER TABLE entry RENAME COLUMN spent_on TO entry_date;
ALTER TABLE entry RENAME COLUMN paid_by TO member_id;
ALTER INDEX spending_by_date RENAME TO entry_by_date;
ALTER TABLE entry RENAME CONSTRAINT spending_category_or_note TO entry_category_or_note;
