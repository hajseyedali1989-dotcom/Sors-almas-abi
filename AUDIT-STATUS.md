# ALMAS ABI 1.2.4 — technical release status

## Current repository state

- This is an independent reconstruction; the unavailable original source and its production data have not been recovered.
- Release work is on `fix/safe-database-bootstrap`, reviewed in pull request #1. The default branch `main` has not been changed by this pull request.
- No production deployment or production data migration has been performed.

## Work in the review branch

- Adds a guarded database preparation entry point. A completely empty schema receives `db/schema.sql`; unrelated, partial, or unsupported non-empty schemas are rejected before migration DDL is applied.
- Adds schema classification unit tests and PostgreSQL integration coverage for fresh and supported prior schemas, including concurrent/repeated preparation.
- Adds GitHub Actions for dependency audit, unit tests, syntax checks, HTTP smoke tests, and disposable PostgreSQL integration tests.
- The existing deployment configuration is unchanged.

## Automated validation — passed

GitHub Actions passed on current PR head `915b8791037d6ae1f2d8d33fca7a5aacfa1a39c7`:

- `npm test`: 54 passed, 0 failed; 2 PostgreSQL tests are skipped in this phase and run separately.
- `npm run check`: passed.
- `npm run test:smoke`: 8 passed, 0 failed.
- `npm run test:postgres`: 2 passed, 0 failed against disposable PostgreSQL 16. The tests cover guarded fresh-schema initialization and concurrent upgrade of a supported prior schema.
- `npm audit --omit=dev`: 0 production dependency vulnerabilities reported.

These are automated CI results. They do not establish production readiness.

## Remaining release blockers

1. Commit a reviewed dependency lockfile so builds are reproducible.
2. Complete end-to-end acceptance in a real staging environment.
3. Rehearse backup restoration and rollback.
4. Review production secrets, environment configuration, operational support, and monitoring.
5. Approve data migration mapping and parity checks. The unavailable original source prevents any claim of parity with the former application.
6. Finalize real payment, messaging, map, media, currency/fees, and delivery-policy requirements before enabling those services.

## Release decision

**Not approved for production release yet.** Automated checks pass, but staging acceptance, a committed lockfile, backup/restore rehearsal, and an owner-approved rollback plan remain mandatory. Production remains untouched.
