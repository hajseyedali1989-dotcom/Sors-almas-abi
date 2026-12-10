# ALMAS ABI 1.2.4 — technical release status

## Current repository state

- The application is an independent reconstruction; the unavailable original source and its production data have not been recovered.
- Release work is being prepared on `fix/safe-database-bootstrap` and reviewed in pull request #1. The default branch `main` has not been changed by that pull request.
- The database preparation code and its tests have not yet been executed in this session against a real PostgreSQL server.
- No production deployment or data migration has been performed.

## Work in the review branch

- Adds a guarded database preparation entry point. A completely empty schema receives `db/schema.sql`; an unrelated, partial, or unsupported non-empty schema is rejected before migration DDL is applied.
- Adds schema classification unit tests.
- The migration runner discovers the four numbered SQL migrations, checksums each migration, serializes concurrent runs with an advisory lock, and records each migration in the same transaction as its SQL.
- Adds a GitHub Actions workflow to run the Node test suite, syntax checks, HTTP smoke tests, and disposable PostgreSQL integration tests on pull requests and pushes.
- The Railway deployment configuration is intentionally not part of this GitHub-focused change set.

## Validation evidence

- No test command has been executed by the current assistant session. Any earlier pass counts recorded in repository notes are historical notes and have not been independently reproduced here.
- GitHub currently reports no workflow runs or commit status checks for the review-branch head.
- The GitHub Actions workflow added in this branch must run successfully before the pull request is considered ready.
- PostgreSQL integration tests use a disposable schema and require explicit opt-in with `ALMAS_ALLOW_DISPOSABLE_DB_TESTS=1`.

## Release blockers

1. A successful GitHub Actions run is required.
2. A reviewed dependency lockfile and dependency vulnerability review are required.
3. Fresh-schema installation and upgrade migrations must pass against a disposable PostgreSQL instance.
4. The app needs an actual staging environment and end-to-end checks for authentication, role boundaries, orders, manual payments/refunds, support, courier workflows, and admin operations.
5. Backup restoration and rollback must be rehearsed before any production data is touched.
6. Product owner decisions are still needed for real payment gateway, messaging, map provider, media uploads, currency/fees, and operational delivery policies.
7. Data parity with the unavailable original system cannot be claimed without source access and approved migration mappings.

## Release decision

**Not approved for production release.** Keep production and the default branch untouched until all automated and staging gates pass and the owner approves the release.
