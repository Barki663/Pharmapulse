# PharmaPulse Architecture

## Logical layers
1. Flutter Android client: role-aware navigation, offline local queue, camera/GPS, notifications, voice UI.
2. API gateway/authentication: access tokens, refresh/session policy, role and permission checks, tenant context.
3. Domain modules: organization, people/territories, sales, targets, attendance, field activity, doctor CRM, expenses, OPS, incentives, market intelligence, learning/simulation, messaging, meetings, subscriptions and support.
4. Background workers: PDF extraction, report generation, notifications, forecasts, media processing and synchronization.
5. Data services: PostgreSQL, Redis, encrypted object storage, backups and monitoring.
6. Specialized realtime/AI services: WebRTC SFU for Meeting Hall; speech and AI orchestration for Pulse Buddy and doctor simulations.

## Tenant isolation
- Every company-owned row carries a `tenant_id`.
- Resolve tenant from authenticated membership, never trust a client-supplied tenant ID by itself.
- Enforce tenant scoping in service/repository layers and PostgreSQL row-level security where appropriate.
- Super Admin access uses a separate privileged path, explicit reason/session, least privilege and security logging.
- Files and object-storage keys are tenant-scoped; signed URLs are short-lived.

## Employee identity continuity
Keep immutable internal `person_id` separate from the reusable employee code. Employment/territory assignments have effective start/end dates. Reports can aggregate continuity by employee code while retaining which person held the code during each period. Do not merge person identities in the database.

## Offline synchronization
Use client-generated UUIDs, idempotency keys, server receipt timestamps and conflict policies. Offline GPS/attendance records remain marked unverified until server validation. Never silently overwrite a conflicting server record.

## Security baseline
TLS in transit, encryption at rest, secure token storage, server-side authorization, rate limiting, secrets management, audit events for sensitive business changes, backup restore tests, dependency scanning and independent penetration testing before launch.

## Meetings
Meeting Hall requires a dedicated WebRTC SFU/media plane, signaling, TURN, recording pipeline, access control and capacity planning. Do not attempt to carry audio/video through the normal application API.

## AI safety and correctness
Company-approved promotional material, general medical education and competitor intelligence must remain separately labelled. The assistant must not invent indications, doses, trial results or promotional claims. Unverified or conflicting content is flagged for human review.

## Initial identity and commercial data model
The Prisma schema in `backend/prisma/schema.prisma` establishes the initial relational model for Company, User, Membership, EmployeeProfile, EmployeeAssignment, CompanyApplication, Subscription, Payment and AuditEvent. Employee identity (`EmployeeProfile.id`) is distinct from the reusable company employee code; dated assignments preserve historical responsibility. Payment records are reviewed manually, and early-renewal periods start after the existing paid subscription end date.

Important: a schema and tenant helper do not by themselves secure a deployed service. Before production, implement verified JWT authentication, role/permission guards, PostgreSQL row-level security, transactional onboarding/payment workflows, rate limiting, password hashing, device controls, and security tests. Never expose company data endpoints before those controls are in place.

## Authentication foundation (implemented in source)

- `POST /api/v1/auth/login`: platform/company account login by email or phone; field employees can use their active platform-unique employee code.
- `GET /api/v1/auth/me`: returns the authenticated identity and server-derived company context.
- `POST /api/v1/auth/change-password`: verifies the current password and updates the password hash.
- Passwords use Node.js `scrypt` with a per-password random salt. Raw passwords are never stored.
- API tokens are signed HS256 bearer tokens with an eight-hour expiry. Configure a random `JWT_SECRET` of at least 32 characters.
- Employee login resolves the current active assignment and active company membership on the server. A company ID or role supplied by the client is never accepted as authorization context.
- `ValidationPipe` rejects unexpected request fields and validates DTOs.
- Initial Super Admin bootstrap is performed by `npm run db:seed:super-admin` using one-time environment variables. The script refuses to create a second Super Admin.

### Local backend setup

1. Copy `.env.example` to `.env` and configure `DATABASE_URL`, `JWT_SECRET` and explicit `CORS_ORIGINS`.
2. Install dependencies with `npm install`.
3. Run `npm run db:generate`, then `npm run db:validate` and the reviewed Prisma migration.
4. Set `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, and `SUPER_ADMIN_PASSWORD` (minimum 12 characters) and run `npm run db:seed:super-admin` once.
5. Remove bootstrap secrets from the environment after successful creation.

This is a development authentication foundation. Before production deployment, add refresh-token rotation, TLS termination, rate limiting/WAF, secret management, security testing, database row-level tenant controls, and a formal account recovery procedure. Biometric login is a mobile-device capability and must be implemented in the Flutter client using Android's OS biometric APIs; the server stores no biometric templates.

## Android sign-in client (source added)

- Flutter login supports administrator sign-in by email/phone and employee sign-in by employee code.
- Access tokens are stored with `flutter_secure_storage`, not plain preferences.
- App restores a saved session by calling `/auth/me`; invalid sessions are cleared.
- Sign-out removes the locally stored access token.
- Set the API URL at build time, for example `--dart-define=API_BASE_URL=https://api.example.com/api/v1`. The emulator default is `http://10.0.2.2:3000/api/v1`.
