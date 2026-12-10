# ALMAS ABI 1.2.4 — technical release status

## Current repository state

- This is an independent reconstruction; the unavailable original source and its production data have not been recovered.
- Release work is on `fix/safe-database-bootstrap`, reviewed in pull request #1. The default branch `main` has not been changed by this pull request.
- No production deployment or production data migration has been performed.
- The supplied `blu-diamond-api-production.up.railway.app` address belongs to the live production API, not staging. The separate `BLU DIAMOND TEST` project currently has no active services in its testing environment.

## Work in the review branch

- Adds a guarded database preparation entry point. A completely empty schema receives `db/schema.sql`; unrelated, partial, or unsupported non-empty schemas are rejected before migration DDL is applied.
- Adds schema classification unit tests and PostgreSQL integration coverage for fresh and supported prior schemas, including concurrent/repeated preparation.
- Adds GitHub Actions for dependency audit, unit tests, syntax checks, HTTP smoke tests, disposable PostgreSQL integration tests, and backup/restore verification.
- Adds and commits `package-lock.json`; CI uses `npm ci` for deterministic dependency installation.
- The existing deployment configuration is unchanged.

## Automated validation — passed

GitHub Actions workflow run `48651251957` completed successfully on commit `e28f295925390af7752b4c70de562b44c9568b8d`:

- Lockfile generation and `npm ci`: passed; the lockfile is now committed on the review branch.
- `npm audit --omit=dev`: 0 vulnerabilities.
- `npm test`: 54 passed, 0 failed; 2 PostgreSQL integration tests are skipped in this unit-test phase and run separately.
- `npm run check`: passed.
- `npm run test:smoke`: 8 passed, 0 failed.
- `npm run test:postgres`: 2 passed, 0 failed against disposable PostgreSQL 16.
- Backup/restore rehearsal: passed against disposable PostgreSQL 16; a test row was dumped, restored into a separate database, and verified.

The CI workflow is being rerun against the latest lockfile-containing PR head. These automated results do not establish production readiness.

## Remaining release blockers

1. Configure an isolated, active staging environment with its own disposable database; do not use the production API or database for acceptance tests.
2. Complete end-to-end acceptance in staging, including registration, login, roles, orders, payments, support, and readiness checks.
3. Rehearse the owner-approved production rollback procedure. The disposable backup/restore test is not a production rollback rehearsal.
4. Review production secrets, environment configuration, operational support, and monitoring.
5. Approve data migration mapping and parity checks. The unavailable original source prevents any claim of parity with the former application.
6. Finalize real payment, messaging, map, media, currency/fees, and delivery-policy requirements before enabling those services.

## Release decision

**Not approved for production release yet.** Reproducible dependencies, automated checks, disposable PostgreSQL integration, and disposable backup/restore are verified. Real staging acceptance and a production rollback plan remain mandatory. Production remains untouched.
