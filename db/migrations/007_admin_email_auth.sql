BEGIN;
-- Revoke pre-existing administrator sessions so phone-only admin tokens cannot
-- remain valid after administrator authentication moves to the email-only route.
UPDATE users
SET token_version = token_version + 1,
    updated_at = now()
WHERE role = 'admin';
COMMIT;
