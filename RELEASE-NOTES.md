# ALMAS ABI — Release notes

## 1.2.3 — migration safety and release preparation

- Replace the `psql`-dependent migration command with a Node.js migration runner using the application's PostgreSQL driver.
- Serialize concurrent migration runs with a PostgreSQL advisory lock.
- Record SHA-256 checksums for migrations, skip previously applied files, and stop if an applied migration is edited.
- Add regression tests for migration ordering, re-runs, checksum drift and transaction-boundary validation.
- Verification: 44 tests pass, 8 HTTP smoke tests pass, and all JavaScript syntax checks pass.
- Release remains blocked: npm registry DNS resolution failed, so dependencies and lockfile could not be installed/generated; no real PostgreSQL or staging test was possible. Production was not changed.

## 1.2.2 — security and hardening review

- Revoke all existing sessions whenever an administrator changes a user's role or active status by incrementing `token_version`; reactivating an account does not revive old tokens.
- Harden bootstrap administrator input validation, including email shape, display-name length and bcrypt's 72-byte UTF-8 password limit.
- Enforce a byte-accurate 1 MB JSON body limit, reject non-object JSON bodies, and return 400 for malformed percent-encoded static paths.
- Verification: 41 tests pass; JavaScript syntax checks pass; 8 HTTP smoke tests pass.
- Release remains blocked pending real PostgreSQL migration/integration tests, dependency installation and audit, staging acceptance, and backup/restore rehearsal. Production was not changed.

## 1.2.1

- Validate the destination card number with a 16-digit Luhn check before saving it.
- Block new orders server-side until a valid card-transfer destination is configured; the customer UI explains why ordering is disabled.
- Correct the admin settings explanation: delivery fees are included in order totals, commission is recorded per order, and seller settlement remains manual.
- Add three regression tests covering card validation, the order-creation guard and the admin settings explanation.

## Verification in this workspace

- `npm test`: 24 tests passed.
- `npm run check`: all JavaScript syntax checks passed.
- Local HTTP smoke test with a temporary mocked PostgreSQL adapter: `/health`, `/ready`, public payment config, Persian homepage and security headers returned expected responses. This is not a real database integration test.

## 1.2.0

## 1.2.0

- Persian RTL interface for customer, seller, courier, support and administration roles.
- PostgreSQL schema, incremental migration for existing 1.1.1 reconstruction databases, and Railway Docker configuration.
- Authentication, bcrypt password hashing, JWT sessions, logout revocation, role checks and rate limits.
- Business approval, menu management, server-side order pricing, configurable delivery fee and per-order commission calculation.
- Manual card-to-card payment: admin-managed bank details, customer transfer details, admin review, duplicate-pending protection and payment gating before order processing.
- Sequential order state transitions, courier assignment and location, map handoff through OpenStreetMap, and one-time courier cancellation penalties.
- Support tickets, private internal notes, assignment, claiming, escalation and closure with role isolation.
- Admin settings, user management, moderation, payment review, courier penalty, commission and audit summaries.
- Readiness endpoint checks the required database tables before the service is considered ready.

## 1.2.0 verification (historical)

- `npm test`: 21 tests passed at that release.
- `npm run check`: all JavaScript syntax checks passed.
- HTTP smoke tests: health response, missing-schema readiness rejection, public config, Persian shell, security headers and path-traversal handling.

## Not verified / intentionally excluded

- Real PostgreSQL schema execution and end-to-end database integration: no PostgreSQL server/client was available in this workspace.
- Real dependency installation: npm registry DNS/network access failed.
- Railway staging deployment: the BLU DIAMOND TEST environment currently has no configured services available to run this source against.
- Production deployment or production database changes: none performed.
- SMS/push provider, online payment gateway, live map SDK, file/media upload, native mobile apps, automatic seller payout and geographic zone management.
- Full parity with the unavailable original source tree.

This is an editable independent reconstruction, not a drop-in replacement for the original production app. Do not deploy it over production until the migration and end-to-end acceptance tests pass on a real staging PostgreSQL database.

## 1.2.1 review fixes (unreleased verification build)

- Added an additive migration for existing 1.1.1 reconstruction databases to add the support role, card-transfer payment columns, payment review records and indexes.
- Added a combined migration command; legacy order payment states are intentionally not guessed or silently changed.
- Reject the documented example JWT placeholder and repeated-character secrets at startup.
- Added regression coverage for the new migration and JWT secret checks.
- Verification in this workspace: 26 tests pass and JavaScript syntax checks pass.
- Still not release-approved: real PostgreSQL migration/integration, dependency installation/audit, staging deployment, end-to-end role workflows, backup/restore rehearsal and acceptance testing.

## اصلاحات تکمیلی بازبینی ۱.۲.۱

- افزودن migration افزایشی ۰۰۴ برای پیگیری بازپرداخت دستی سفارش‌های پرداخت‌شده و لغوشده.
- ایجاد صف بازپرداخت در پنل مدیریت؛ ثبت انجام بازپرداخت فقط پس از تأیید صریح مدیر و با امکان ثبت شماره پیگیری.
- جلوگیری از تأیید پرداخت سفارش لغوشده و امکان رد درخواست واریز معلق آن.
- افزودن smoke test HTTP تکرارپذیر با درایورهای stub؛ این تست جایگزین PostgreSQL واقعی نیست.

- به‌روزرسانی وابستگی‌های مستقیم به `bcryptjs 3.0.3`، `pg 8.23.1` و `jsonwebtoken 9.0.3` و محدودسازی صریح الگوریتم JWT به HS256.
- ثبت ۳۷ تست تکرارپذیر؛ ۵ مورد از آن‌ها smoke test HTTP با adapterهای ساختگی هستند و آزمون PostgreSQL واقعی محسوب نمی‌شوند.
- محاسبات هزینه و جریمه با واحد خرد صحیح و کنترل سقف `numeric(14,2)` انجام می‌شود؛ مبلغ ارسالی کارت‌به‌کارت نیز به‌صورت رشتهٔ ده‌دهی دقیق تا پایگاه‌داده نگه داشته می‌شود.


## 1.2.4

- Fixed migration discovery for SQL files with leading comments; migrations 002–004 were previously rejected by the runner.
- Made each migration and its checksum-history insert one PostgreSQL transaction, preventing a successful schema change from being left unrecorded.
- Switched advisory-lock key derivation to PostgreSQL's 64-bit `hashtextextended`.
- Added rejection of migration-history entries that are not present in the deployed build.
- Added tests for real migration discovery, transaction ordering, rollback, and unknown history entries.
- Added optional PostgreSQL integration tests for fresh schema setup and concurrent migration runs; they require an explicit disposable-database opt-in.
- Verification: 48 unit/HTTP tests pass, 2 real-PostgreSQL integration tests are skipped without explicit database configuration, 8 HTTP smoke tests pass, and all JavaScript syntax checks pass.


## 1.2.4 — verified CI and release status

- Added a committed npm lockfile and reproducible `npm ci` installation.
- GitHub Actions now verifies dependency audit, 54 unit/HTTP tests, syntax checks, 8 HTTP smoke tests and 2 PostgreSQL 16 integration tests.
- Added a disposable PostgreSQL backup/restore rehearsal; a test record was restored into a separate database and verified.
- Latest CI and lockfile/backup workflow runs on the review branch completed successfully.
- Staging acceptance is still blocked: the separate BLU DIAMOND TEST environment has no active services, and the hosting workspace's free-plan resource limit prevented provisioning the isolated database/API. The production API was not used for mutating tests.
- Production rollback rehearsal and data-parity approval remain outstanding. No production deployment or database change was made.
