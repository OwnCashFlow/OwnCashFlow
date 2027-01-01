-- The app has already created the owner. Both passwords are "an old password".
UPDATE app_user
SET display_name = 'Sam', password_change_required = FALSE,
    password_hash = '{bcrypt}$2y$10$EVBu7zRWBVu0z3doIH7hcuZ1taP.nU7XmkPNe37SDOm8n7b2otmTO'
WHERE username = 'owner';

INSERT INTO app_user (username, display_name, password_change_required, password_hash)
VALUES ('kim', 'Кім', FALSE, '{bcrypt}$2y$10$EVBu7zRWBVu0z3doIH7hcuZ1taP.nU7XmkPNe37SDOm8n7b2otmTO');

INSERT INTO household_member (household_id, user_id, role)
SELECT household.id, app_user.id, CASE username WHEN 'owner' THEN 'OWNER' ELSE 'MEMBER' END
FROM household, app_user;
