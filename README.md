# PharmaPulse — Android-first complete-release foundation

PharmaPulse is being engineered as a complete multi-company pharmaceutical field-force SaaS product, with Android as the launch client. This repository is a growing engineering foundation, not yet a finished or production-ready application.

## Agreed product scope
- Roles: SPO/MR, ASM, RSM, Company Admin and platform Super Admin.
- Multi-tenant company workspaces with strict data isolation.
- Company registration approval, trial/subscription lifecycle and manual advance-payment verification.
- Employee hierarchy, reusable employee-code continuity and territory assignments.
- Sales, distributor PDF imports, targets, forecasting, attendance, GPS field activity, DAR, doctor CRM, expenses, OPS, rankings, incentives and market intelligence.
- Pulse Buddy and compulsory AI Doctor Chamber Simulator.
- Messaging, announcements, notifications and native PharmaPulse Meeting Hall.
- Super Admin platform management, support, backups and infrastructure monitoring.

## Technology direction
- Android client: Flutter + Dart + Material 3.
- API: NestJS + TypeScript.
- Database: PostgreSQL + Prisma.
- Planned supporting infrastructure: Redis/background jobs, encrypted S3-compatible object storage, speech/AI services and WebRTC SFU/TURN for Meeting Hall.

## Repository
- `mobile/`: Flutter Android starter.
- `backend/`: NestJS API foundation and initial Prisma data model.
- `backend/prisma/schema.prisma`: company, user, membership, employee identity/assignment, onboarding, subscription and payment models.
- `docs/`: architecture, build plan and security notes.

## Start locally
Prerequisites: Flutter stable, Android SDK, Node.js LTS, PostgreSQL.

```bash
# API
cd backend
cp .env.example .env
npm install
npm run db:validate
npm run db:generate
npm run db:migrate:dev
npm run start:dev

# Android app (separate terminal)
cd mobile
flutter pub get
flutter run
```

Do not use real employee/company data until authentication, authorization, tenant isolation, migrations, backup restore and security testing are complete. Configure secrets independently per environment; never commit `.env`.

## Current development milestone

The backend includes an initial authentication flow for Super Admin, Company Admin and employee accounts, password hashing, bearer-token validation, authenticated identity lookup and password change. The Flutter source includes an API-connected login screen, secure token storage, session restoration and sign-out. See `docs/ARCHITECTURE.md` for setup instructions and limitations. This source has not yet been compiled or integration-tested in this environment because project dependencies and Flutter tooling are not installed here. The Flutter Android platform wrapper must still be generated with Flutter tooling before building an APK.

## Latest development milestone

Company onboarding and employee management API foundations are now included:
- Public company application submission and Super Admin review/approval/rejection.
- Approval creates the initial Company Admin and a configurable 14-day default trial.
- Company Admin employee creation, listing, deactivation and transfer.
- Designation-specific employee code validation and immutable person/assignment history.
- Database-enforced uniqueness for currently active employee codes.

See `backend/README.md` for endpoint contracts and setup notes.

## Latest development milestone: Territory Management

The backend now includes the normalized Company -> Region -> Area -> Territory hierarchy, designation-specific employee assignment scope, manager/area consistency checks, role-scoped hierarchy reads, and safe deactivation rules. See `docs/MILESTONE_05_TERRITORY_MANAGEMENT.md` and the backend README for endpoints and migration notes.

The migration chain now includes a fresh-database baseline followed by the active employee-code index and territory hierarchy migration. Validate/generate the Prisma client and apply migrations in a disposable PostgreSQL staging database before production use.

## Latest development milestone: Doctor CRM

Added company-scoped doctor profiles and generated Doctor IDs, specialty and clinic details, A/B/C potential, possible-duplicate review flags, MR/territory assignment history, doctor visit records, role-scoped CRM reads, and an initial Android doctor list/search/create screen. Reassignment preserves prior assignments and visits. See `docs/MILESTONE_06_DOCTOR_CRM.md` for routes and limitations. Prisma validation, database migration execution, API integration tests and Android testing are still pending.

## Latest development milestone: Field Operations (Milestone 09)

Added API and database foundations for daily plans, GPS-linked check-in/check-out, GPS-linked doctor visits, idempotent offline event ingestion, automatic DAR generation on checkout, and MR -> ASM -> RSM -> Company Admin report review. Added a Flutter Field Operations screen for daily activity, doctor selection and daily-plan submission, plus a management DAR review queue. See `docs/MILESTONE_09_FIELD_OPERATIONS.md`.

Important remaining integration work: Android camera/selfie and GPS capture, private media upload/storage, liveness checks, durable local offline queue and automatic retry, visit-entry UI, and full compile/migration/integration/device testing. The current UI intentionally does not pretend that selfie attendance is live before those dependencies are connected.

## Milestone 10 — Expense management foundation

Added a company-scoped expense claim module and Android expense calendar screen.

- Employee claims can be entered for any past/current date in the current company-local month; previous months are read-only and future-dated claims are rejected.
- Categories: fuel/transport, food, hotel/accommodation and other.
- Travel fields: local/outstation duty, stations, start/end station, kilometres, fare and notes.
- Company Admin can configure effective-dated local daily allowance, additional outstation allowance and per-kilometre rate separately for MR, ASM and RSM.
- Outstation allowance is additive to the local daily allowance. Mileage is calculated from kilometres multiplied by the effective per-kilometre rate.
- One daily allowance is attached to the first non-rejected claim for an employee/date to avoid duplicate daily allowance calculations across multiple category claims.
- Approval chain is configurable by designation and enforced sequentially; default chains are MR → ASM → RSM → Company Admin, ASM → RSM → Company Admin, and RSM → Company Admin.
- Approvers are restricted to their assigned area/region; Company Admin can review all company claims.
- Monthly calendar reports NO_ENTRY, PENDING, APPROVED, REJECTED or MIXED status by date. Company Admin summary groups totals by employee and status.
- Rejected claims can be corrected and resubmitted in the current month.
- No reimbursement payment tracking, payment status or monthly expense budget is included, per product decisions.

### Milestone 10 implementation limits

The database reserves a private receipt object key, but binary receipt upload/private object-storage integration is not yet implemented. The Android form captures expense and travel details, and the current UI includes approval queues and Company Admin policy configuration. Receipt photo attachment and secure object-storage upload remain to be integrated. The module has not been compiled against installed dependencies or run against PostgreSQL in this environment.
## Integration review

See [docs/INTEGRATION_REVIEW.md](docs/INTEGRATION_REVIEW.md) for source-level integration checks, the correction made during review, and the local commands required for full backend and Android validation.
