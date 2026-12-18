# Complete-release build plan

The product is intended for one complete public release. Internal milestones are for engineering and QA only; they are not partial public launches.

1. Foundation: authentication, tenant isolation, role/permission model, organization hierarchy, device/session controls.
2. Field operations: employee profiles, territories, attendance, GPS events, daily plans, visits, DAR, offline sync.
3. Commercial operations: product catalogue, distributor PDF ingestion/review, sales, targets, forecasting, doctor CRM.
4. Management: expenses, OPS, rankings, incentives, market intelligence, campaigns and approvals.
5. AI learning: approved-content library, Pulse Buddy, voice doctor simulation, adaptive learning and scoring.
6. Collaboration: announcements, messaging, notifications, Meeting Hall, webinars, recordings, polls and attendance reports.
7. Platform operations: Super Admin, company onboarding, advance packages, payment verification, renewals, support tickets, staff permissions, backups and monitoring.
8. Release readiness: integration tests, tenant-isolation tests, offline/recovery tests, load tests, security review, accessibility/device compatibility checks, Play Store preparation and operational runbooks.

A module is not complete merely because its screen exists. Each module needs API, persistence, authorization, error handling, analytics, tests and documentation.

## Foundation milestone: identity, tenant and onboarding data model
Implemented in this starter:
- PostgreSQL/Prisma schema for companies, users, company memberships and role assignments.
- Separate immutable person identity and time-bounded employee-code assignments to preserve replacement history.
- Company application review states, subscriptions, package durations, payment verification records and audit-event storage.
- Tenant-context helper that derives company scope from a verified principal rather than trusting client-supplied tenant IDs.
- Onboarding business rules for trial windows and advance renewal start dates.

Not yet production-complete: authentication/token issuance, password reset flows, device binding, authorization guards, PostgreSQL row-level security policies, file upload security, admin endpoints, migrations, integration tests and deployment secrets. These must be completed and tested before any real company data is entered.

## Milestone 5 — Territory management and reporting hierarchy

Implemented source foundation:
- Company-scoped Region, Area and Territory data models.
- Company Admin create and activate/deactivate endpoints.
- Role-scoped hierarchy reads for RSM, ASM and MR.
- RSM-to-region, ASM-to-area and MR-to-territory assignment structure.
- Reporting-manager scope checks for ASM and MR.
- Employee assignment history now records region, area and territory IDs.
- RSM/ASM employee lists are scoped to their assigned region/area; MR list is self-scoped.
- Deactivation safeguards prevent orphaning active child units or current employees.

Before production deployment, run Prisma schema validation/client generation and apply the migration in a staging database. Existing legacy free-text territory IDs require mapping to UUID records; non-UUID values are converted to NULL by the migration and must be reconciled before production rollout.
