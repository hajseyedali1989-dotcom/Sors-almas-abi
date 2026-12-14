BEGIN;
-- Never infer super-admin status from the presence of an email address.
-- The only supported promotion path is the explicit one-time bootstrap command.
UPDATE users
SET is_super_admin=false,
    admin_permissions=admin_permissions - 'staff'
WHERE is_super_admin=true;
COMMIT;
