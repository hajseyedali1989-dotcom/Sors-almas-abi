# ALMAS ABI 1.2.4 — technical release status

## Repository state

- This is an independent reconstruction. The unavailable original source and its production data have not been recovered.
- Release work is isolated on `fix/safe-database-bootstrap`, reviewed in draft pull request #1. The default branch `main` remains unchanged by this work.
- No production deployment or production database migration has been performed.
- The supplied `blu-diamond-api-production.up.railway.app` address is the live production API and is not used for mutating acceptance tests.

## Verified in GitHub Actions

On review-branch commit `dc14c08ccdece4296b453ef488797cf64fd4dd23`, the latest CI run #42 and the lockfile/integration/backup workflow both completed successfully:

- `package-lock.json` committed; `npm ci` passed.
- `npm audit --omit=dev`: zero production dependency vulnerabilities.
- `npm test`: 54 passed, 0 failed; two PostgreSQL integration tests run in a separate job.
- `npm run check`: passed.
- `npm run test:smoke`: 8 passed, 0 failed.
- `npm run test:postgres`: 2 passed, 0 failed against disposable PostgreSQL 16.
- Backup/restore rehearsal passed against disposable PostgreSQL 16. A test record was dumped, restored into a separate database and verified.

The exact latest PR head has a green CI run: locked dependency installation, production dependency audit, unit/HTTP tests, syntax checks, smoke tests and PostgreSQL integration all passed. The lockfile workflow also passed its disposable backup/restore verification.

## Feature coverage

The documented reconstruction includes role-based registration/login, customer/seller/courier/support/admin workflows, business and menu management, server-side order pricing, manual card-transfer payment review, manual refund queue, courier assignment/location updates, support tickets/private notes, ad moderation and admin reporting.

Not implemented or not connected to real providers: online payment gateway, SMS/push notifications, live interactive maps, media uploads, native mobile apps, automatic seller payouts, and geographic-zone management. Seller settlement remains manual. These are not to be advertised as release-ready features.

## Staging status

- A separate Railway project named `BLU DIAMOND TEST` and a `testing` environment exist, but the environment currently has no active deployed services.
- Attempting to provision the isolated PostgreSQL/API in that project was blocked by the workspace's Free-plan resource limit. No staging URL was created.
- Do not test registration, payments, or other mutating workflows against the production API.
- No production variables, services, database, or deployments were changed.

## Remaining release blockers

1. Obtain sufficient hosting resources or another isolated staging host, then provision a separate disposable PostgreSQL database and deploy this review branch.
2. Complete end-to-end acceptance in staging: registration/login/logout, roles, business/menu, orders, manual payments/refunds, courier workflow, support, ads, health and readiness.
3. Rehearse a production rollback plan with the owner. The disposable backup/restore CI rehearsal is not a production rollback rehearsal.
4. Review production secrets, environment configuration, monitoring and operational support.
5. Approve migration mapping and data parity. No parity with the unavailable original source/data can be claimed without evidence.

## Release decision

**Not approved for production release yet.** Reproducible dependencies, automated tests, PostgreSQL integration and disposable backup/restore are verified on the latest green PR head. Real staging acceptance and a production rollback plan remain mandatory. Keep the pull request in draft and do not deploy to production until these gates and owner approval are complete.
