CREATE TABLE two_factor (
    user_id        UUID PRIMARY KEY REFERENCES app_user,
    -- Readable, because the server calculates the codes from it.
    secret         BYTEA NOT NULL CHECK (octet_length(secret) = 20),
    -- False between scanning the QR code and the first right code. Sign-in asks for no code until then.
    confirmed      BOOLEAN NOT NULL DEFAULT FALSE,
    -- The 30 seconds the last accepted code belonged to. That code and older ones are refused.
    last_used_step BIGINT
);

CREATE TABLE recovery_code (
    user_id   UUID NOT NULL REFERENCES two_factor ON DELETE CASCADE,
    -- SHA-256 is enough: the codes are random with 80 bits, unlike passwords.
    code_hash BYTEA NOT NULL,
    PRIMARY KEY (user_id, code_hash)
);
