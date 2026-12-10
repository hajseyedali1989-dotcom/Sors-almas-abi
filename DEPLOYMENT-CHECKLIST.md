# ALMAS ABI — staging and release checklist

This checklist is a release gate, not a claim that all steps have passed.

## Repository and build

- [x] Pull request exists for review; no unrelated deployment-platform configuration changes.
- [ ] GitHub CI passes on the exact latest pull-request head.
- [x] Dependencies install reproducibly from committed `package-lock.json` using `npm ci`.
- [x] Production dependency vulnerability review completed; `npm audit --omit=dev` reports 0 vulnerabilities.
- [x] `npm test`, `npm run check`, and `npm run test:smoke` pass in the lockfile verification workflow.

## Database validation

- [x] Use a disposable PostgreSQL 16 database for automated integration tests.
- [x] Verify a truly empty schema is initialized by `db/schema.sql`.
- [x] Verify migrations 001–004 upgrade a disposable copy of the documented prior ALMAS ABI schema.
- [x] Verify concurrent migration attempts serialize and a repeated run is idempotent.
- [x] Verify unrelated, partial, and unsupported schemas are rejected without applying migration DDL.
- [x] Verify checksums detect any modification to an already-applied migration.
- [x] Verify backup restoration into a separate disposable database.
- [ ] Rehearse the production rollback procedure with an owner-approved plan.

## Application acceptance

- [ ] Configure a real isolated staging environment with a separate database. The supplied production URL is not staging; the separate test project currently has no active services.
- [ ] Register, login, logout, session revocation, and account disable/reactivate.
- [ ] Role-based access and last-active-admin protection.
- [ ] Business registration, moderation, menu and stock management.
- [ ] Server-side order pricing, fees, commission, and order state transitions.
- [ ] Manual transfer submission/review and payment gating.
- [ ] Courier assignment, location authorization, cancellation penalty.
- [ ] Manual refund workflow for confirmed paid orders.
- [ ] Support ticket assignment, private notes, escalation, and ownership boundaries.
- [ ] Advertisement moderation and audit trail.
- [ ] Health/readiness checks and graceful shutdown.
- [ ] End-to-end tests against the real staging database.

## Production approval

- [ ] Staging acceptance signed off.
- [ ] Data migration mapping and parity checks approved; no legacy payment is assumed paid without evidence.
- [ ] Backup and rollback plan rehearsed.
- [ ] Secrets and production environment variables reviewed.
- [ ] Owner explicitly approves the production release.

Do not apply reconstruction migrations to an unknown database. Do not claim production readiness based only on unit tests or a successful build.
