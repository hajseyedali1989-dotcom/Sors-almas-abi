# ALMAS ABI — staging and release checklist

This is a release gate. Passing CI does not by itself approve production release.

## Repository and build

- [x] Review work isolated in draft PR #1; `main` has not been merged or changed by this PR.
- [x] Committed `package-lock.json`; `npm ci` passed.
- [x] `npm audit --omit=dev` reports 0 production dependency vulnerabilities.
- [x] `npm test`: 54 passed, 0 failed.
- [x] `npm run check` passed.
- [x] `npm run test:smoke`: 8 passed.
- [x] `npm run test:postgres`: 2 passed against disposable PostgreSQL 16.
- [x] Backup/restore rehearsal passed against a separate disposable PostgreSQL 16 database.
- [x] Fresh CI passed on PR head `dc14c08ccdece4296b453ef488797cf64fd4dd23` (run #42); the lockfile/backup workflow also passed.

## Database validation

- [x] Empty-schema initialization tested against disposable PostgreSQL.
- [x] Migrations 001–004 tested against disposable prior reconstruction schema.
- [x] Concurrent migration attempts serialize and repeated preparation is idempotent.
- [x] Unrelated, partial and unsupported schemas are rejected before migration DDL.
- [x] Applied migration checksum drift and unknown migration-history entries are rejected.
- [x] Backup restored into a separate disposable database and a test row was verified.
- [ ] Rehearse production rollback with an owner-approved plan.

## Application acceptance

- [ ] Provision isolated staging. The separate `BLU DIAMOND TEST` project exists but has no active deployed services; resource provisioning is currently blocked by the workspace Free-plan limit.
- [ ] Deploy the review branch to staging with a separate disposable database. Never point staging at production data.
- [ ] Register, login, logout, session revocation, and account disable/reactivate.
- [ ] Role-based access and last-active-admin protection.
- [ ] Business registration, moderation, menu and stock management.
- [ ] Server-side order pricing, fees, commission, and order state transitions.
- [ ] Manual transfer submission/review and payment gating.
- [ ] Manual refund workflow for confirmed paid orders.
- [ ] Courier assignment, location authorization, cancellation penalty.
- [ ] Support ticket assignment, private notes, escalation, and ownership boundaries.
- [ ] Advertisement moderation and audit trail.
- [ ] Health/readiness checks and graceful shutdown.
- [ ] End-to-end tests against the real staging database.

## Feature scope to confirm before launch

Implemented in this reconstruction: role-based accounts, business/menu, orders, manual card-transfer review, manual refunds, courier assignment/location, support tickets, ads and admin reports.

Not implemented or not connected to live providers: online payment gateway, SMS/push, live interactive maps, media uploads, native mobile apps, automatic seller payout and geographic-zone management. Do not market these as available until separately implemented and tested.

## Production approval

- [ ] Staging acceptance signed off.
- [ ] Data migration mapping and parity checks approved; no legacy payment is assumed paid without evidence.
- [ ] Backup and rollback plan rehearsed.
- [ ] Secrets and production environment variables reviewed.
- [ ] Owner explicitly approves the production release.

The supplied production API is not a staging target. Do not apply reconstruction migrations to an unknown database. Do not claim production readiness based only on unit tests or a successful build.
