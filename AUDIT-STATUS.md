# ALMAS ABI 1.2.4 — Technical review status

## Changes prepared on branch `fix/safe-database-bootstrap` (not merged or deployed)\n\n- Added `src/prepare-db.js` and `npm run db:prepare` as the Railway pre-deploy command. It installs `db/schema.sql` only when the selected schema is completely empty, applies migrations to a schema matching the expected ALMAS ABI core fingerprint, and refuses unrelated, partial or unrecognized non-empty schemas.\n- Added isolated schema-classifier unit tests. These changes are committed only to a review branch; they have not yet been executed against PostgreSQL or deployed to Railway.\n\n## Verified in this workspace

- `npm test`: 48 passed, 0 failed, 2 PostgreSQL integration tests skipped because `DATABASE_URL` is not configured. Tests include business rules, schema/source checks, migration-runner behavior with a fake client, and HTTP smoke tests using stubbed database/package adapters.
- `npm run check`: all JavaScript syntax checks passed, including the new migration runner.
- `npm run test:smoke`: 8 HTTP smoke tests passed.
- Added `npm run test:postgres` for actual PostgreSQL fresh-schema and concurrent migration checks; it requires a disposable database plus explicit `ALMAS_ALLOW_DISPOSABLE_DB_TESTS=1` opt-in, and has not been run in this workspace.
- The migration runner now discovers all four shipped migrations, including those with leading SQL comments; the prior runner incorrectly rejected migrations 002–004. It serializes runs with a 64-bit PostgreSQL advisory lock, commits each migration and its SHA-256 checksum record atomically, rolls back on failure, skips completed migrations, and rejects changed or unknown migration history.
- JSON request parsing enforces a 1 MB byte limit, accepts only JSON objects, and malformed percent-encoded static paths return 400.
- Role changes and account activation/deactivation increment `token_version`, revoking previously issued sessions.
- Bootstrap administrator input validates email, display name and bcrypt UTF-8 password byte limits.
- JWT signing and verification explicitly restrict HS256; example and repeated-character secrets are rejected.
- Canceled orders with confirmed card-transfer payment enter a manual refund queue; a refund can only be marked complete with a recorded transfer reference.
- Direct dependency versions are pinned to `bcryptjs 3.0.3`, `pg 8.23.1`, and `jsonwebtoken 9.0.3`.

## Release blockers / not verified

- `npm install --package-lock-only` was retried and failed with `EAI_AGAIN` resolving `registry.npmjs.org`; dependencies could not be installed, a lockfile could not be generated, and transitive dependency audit/runtime boot was not completed.
- PostgreSQL client/server and Docker are unavailable in this workspace. Fresh schema installation and migrations 001–004 have not been executed against a real PostgreSQL instance.
- The Railway `BLU DIAMOND TEST` environment was inspected and currently contains no services, volumes, or database; it cannot host staging acceptance in its present state.
- HTTP smoke tests use stub adapters and do not substitute for real PostgreSQL integration or authentication tests.
- No staging deployment, end-to-end test with a real database, or backup/restore rehearsal was performed. The new guarded database preparation path also remains unexecuted against a real PostgreSQL instance.
- Existing order payment states must be reconciled against actual payment records before old in-flight orders are processed. Migrations do not mark legacy orders paid automatically.
- Migrations are intended only for the documented ALMAS ABI reconstruction schema family, not an unknown/production schema.
- No data import/parity comparison against the unavailable original application source was possible.
- Online gateway, SMS/push provider, live map SDK, media upload, native mobile apps, automatic seller payouts and geographic delivery zones remain outside this build.

## Deployment decision

**Not release-approved. Do not deploy this build over production.** A reviewed dependency lockfile, real disposable PostgreSQL migration/integration tests, staging deployment, backup/restore rehearsal, data-parity review, and owner-approved rollback plan remain mandatory. Production remains untouched.
