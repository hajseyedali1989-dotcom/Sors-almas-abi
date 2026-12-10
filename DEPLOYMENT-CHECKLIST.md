# ALMAS ABI — staging and release gate

This reconstruction is not approved for production replacement. The checklist below is a mandatory gate, not a claim that these steps have already passed.

## Before staging

1. Provision a disposable PostgreSQL database on the same major version intended for production.
2. Verify `npm run db:prepare` classifies an empty database as fresh, installs `db/schema.sql`, and then applies migrations 001–004. Verify a matching prior ALMAS ABI schema receives only additive migrations. Verify unknown, partial and unrelated non-empty schemas are refused before any DDL runs.
2. Confirm the database is empty if validating `db/schema.sql`, or confirm its schema fingerprint matches the documented ALMAS ABI reconstruction 1.1.1 family before running migrations 001–004.
3. Take a database backup and verify that the backup file is non-empty and readable before applying any migration.
4. Install dependencies from a reviewed lockfile. A lockfile is currently absent because npm registry DNS resolution failed in the review environment; do not treat `npm install` as a reproducible build until that is resolved.
5. Confirm the migration runner discovers migrations 001–004 (including files with leading comments), records checksums atomically with each migration, and serializes concurrent runs with a 64-bit PostgreSQL advisory lock.
6. Set a unique random `JWT_SECRET` (at least 32 bytes), `DATABASE_URL`, TLS settings as required, and bootstrap credentials. Do not enable paid SMS or an online payment gateway for this stage.

## Staging verification

- Run `npm test`, `npm run check`, and `npm run test:smoke`.
- Apply the schema to a fresh disposable database, then separately test migrations 001–004 against a disposable copy of a matching prior reconstruction schema.
- Test register/login/logout, role changes and session revocation, account disable/reactivate, last-admin protection, business moderation, menu availability, order pricing, card-transfer submission/review, payment gating, courier assignment/status changes, cancellation penalty, manual refund queue, support assignment/internal notes/escalation, ads moderation, and audit records.
- Verify ownership boundaries with at least two customers, two support agents, two sellers and two couriers.
- Verify backup restore into a second disposable database and compare critical row counts and constraints.
- Verify `/health` and `/ready` against the real staging service and database.

## Production gate

Production must remain untouched until all staging checks pass, data parity/migration mapping is approved, an operator has a tested rollback, and the owner explicitly approves the release. Do not run the reconstruction migrations against an unknown or existing production schema. Do not overwrite the existing Railway service source as a shortcut.

## Rollback principle

Prefer rolling back the application image/revision first when the database schema remains backward-compatible. For any schema migration, take a pre-migration backup and rehearse restoration before production. Do not attempt ad-hoc reverse SQL for destructive data changes; restore to a separate database and validate it before switching traffic. Preserve the previous Railway deployment and database backup until post-release acceptance is complete.
