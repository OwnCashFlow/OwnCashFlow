CREATE TABLE action (
    id           UUID PRIMARY KEY DEFAULT uuidv7(),
    household_id UUID NOT NULL REFERENCES household,
    -- Not now(), the start of the transaction: a change that had to wait for another one must come after it.
    happened_at  TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    -- Who did it. Null for what happens on the host: a reset of the owner's password, and the log turned on or off.
    actor_id     UUID,
    type         TEXT NOT NULL,
    -- The entry, category or person concerned. No foreign key, because entries can be deleted.
    subject_id   UUID,
    old_values   JSONB,
    new_values   JSONB,
    FOREIGN KEY (household_id, actor_id) REFERENCES household_member (household_id, user_id)
);

CREATE INDEX action_by_time ON action (household_id, happened_at, id);

ALTER TABLE household_member ADD COLUMN log_notice_confirmed BOOLEAN NOT NULL DEFAULT FALSE;
