CREATE TABLE app_user (
    id                       UUID PRIMARY KEY DEFAULT uuidv7(),
    username                 TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9._-]{0,31}$'),
    display_name             TEXT NOT NULL CHECK (display_name <> '' AND length(display_name) <= 50),
    password_hash            TEXT NOT NULL,
    password_change_required BOOLEAN NOT NULL,
    active                   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE household_member (
    household_id UUID NOT NULL REFERENCES household,
    user_id      UUID NOT NULL UNIQUE REFERENCES app_user,
    role         TEXT NOT NULL CHECK (role IN ('OWNER', 'MEMBER')),
    PRIMARY KEY (household_id, user_id)
);

-- At most one owner per household.
CREATE UNIQUE INDEX household_member_one_owner ON household_member (household_id) WHERE role = 'OWNER';
