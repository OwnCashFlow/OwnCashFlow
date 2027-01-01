-- Only Kim uses two-factor sign-in. The recovery code is k7mq-x2vd-9hbt-w4nc.
INSERT INTO two_factor (user_id, secret, confirmed, last_used_step)
SELECT id, decode('000102030405060708090a0b0c0d0e0f10111213', 'hex'), TRUE, 58900000
FROM app_user WHERE username = 'kim';

INSERT INTO recovery_code (user_id, code_hash)
SELECT id, sha256('k7mqx2vd9hbtw4nc') FROM app_user WHERE username = 'kim';
