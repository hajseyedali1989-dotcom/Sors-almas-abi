# ALMAS ABI — staging and release checklist

This checklist is a release gate, not a claim that the steps have already passed.

## Repository and build

- [ ] Pull request reviewed; no unrelated deployment-platform configuration changes.
- [ ] GitHub Actions passes on the exact pull-request head.
- [ ] Dependencies install reproducibly from a committed, reviewed lockfile.
- [ ] Dependency vulnerability review completed.
- [ ] `npm test`, `npm run check`, and `npm run test:smoke` pass.

## Database validation

- [ ] Use a disposable PostgreSQL database on the intended major version.
- [ ] Verify a truly empty schema is initialized by `db/schema.sql`.
- [ ] Verify migrations 001–004 upgrade a disposable copy of the documented prior ALMAS ABI schema.
- [ ] Verify concurrent migration attempts serialize and a repeated run is idempotent.
- [ ] Verify unrelated, partial, and unsupported schemas are rejected without applying migration DDL.
- [ ] Verify checksums detect any modification to an already-applied migration.
- [ ] Verify backup restoration into a separate disposable database.

## Application acceptance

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
- [ ] End-to-end tests against a real staging database.

## Production approval

- [ ] Staging acceptance signed off.
- [ ] Data migration mapping and parity checks approved; no legacy payment is assumed paid without evidence.
- [ ] Backup and rollback plan rehearsed.
- [ ] Secrets and production environment variables reviewed.
- [ ] Owner explicitly approves the production release.

Do not apply reconstruction migrations to an unknown database. Do not claim production readiness based only on unit tests or a successful build.
