
## Company onboarding and employee management endpoints

All routes are under `/api/v1`.

### Public registration
- `POST /company-applications` — submit legal/display name, company email, optional phone/registration number and contact person. The company is created as `PENDING`; it cannot log in until approved.

### Super Admin
- `GET /super-admin/company-applications?status=SUBMITTED` — list applications.
- `POST /super-admin/company-applications/:id/approve` — body: `adminName`, `adminEmail`, optional `adminPhone`, `temporaryPassword`, `trialDays` (1–90, default 14), `reviewNotes`. Creates the initial Company Admin, activates the workspace and starts a trial. If no temporary password is supplied, one is generated and returned once.
- `POST /super-admin/company-applications/:id/reject` — optional `reviewNotes`.

### Company Admin
- `POST /company/employees` — create an RSM, ASM or MR. Requires `fullName`, `email`, `employeeCode`, `designation`, `temporaryPassword`; optional phone, territory and manager user ID. RSM codes are four digits without a leading zero, ASM codes are five digits beginning with zero, and MR codes are six digits beginning with `00`.
- `GET /company/employees` — list employees in the authenticated company only.
- `POST /company/employees/:userId/deactivate` — deactivate the membership and close the current assignment without deleting history.
- `POST /company/employees/:userId/transfer` — close the current assignment and create a new assignment while retaining the employee code and person identity.

Employee codes are globally unique while assigned. A code becomes reusable after its prior active assignment is closed. A partial unique database index enforces this under concurrent requests. The previous person's internal identity and assignment dates remain intact; replacement reporting can aggregate by employee code without merging user accounts.

**Operational note:** Run `prisma generate` and apply migrations before using these endpoints. The API has not yet been compiled or integration-tested in this environment because dependencies and a PostgreSQL instance are not provisioned here.

## Territory hierarchy (milestone 5)

Company Admin creates a three-level structure: Region -> Area -> Territory.

- RSM assignments reference exactly one region.
- ASM assignments reference exactly one area and must report to an RSM assigned to that area's region.
- MR assignments reference exactly one territory and must report to an ASM assigned to that territory's area.
- A region can have one assigned RSM; an area can have one assigned ASM.
- Deactivation is blocked while active child units or employee assignments remain.
- Region/area/territory deactivation preserves historical assignments.
- Company Admin sees the full structure; RSM sees assigned region(s); ASM sees assigned area(s); MR sees their assigned territory.

### Territory endpoints

- `POST /company/regions` — Company Admin creates a region.
- `POST /company/areas` — Company Admin creates an area under a region.
- `POST /company/territories` — Company Admin creates a territory under an area.
- `GET /company/territory-structure` — returns role-scoped hierarchy.
- `POST /company/regions/:id/active` — activate/deactivate region with `{ "isActive": true|false }`.
- `POST /company/areas/:id/active` — activate/deactivate area.
- `POST /company/territories/:id/active` — activate/deactivate territory.

Employee create/transfer payloads now use UUID `regionId`, `areaId`, or `territoryId` according to designation. Existing free-text territory identifiers must be mapped to newly created UUID territory records before applying this migration in a database that contains live data.

Migration: `20261215000200_territory_hierarchy`.

## Doctor CRM (Milestone 06)

See `docs/MILESTONE_06_DOCTOR_CRM.md` for the endpoint contract, role visibility, duplicate-review behavior and migration notes. Routes are mounted under `/company/doctors` and require active authenticated company membership.

## Field Operations (Milestone 09)

See `docs/MILESTONE_09_FIELD_OPERATIONS.md` for endpoint contracts, role scope, attendance evidence, offline idempotency, DAR review and known integration gaps. New routes are mounted under `/company/field`; doctor visit submissions now require GPS coordinates. Migration: `20261215000400_field_operations`.

The API foundation stores selfie object keys, not image bytes. Private object storage, Android camera/GPS capture, liveness, durable offline queue/retry, and full device-level sync are still required before live field attendance can be enabled.

## Expense API (Milestone 10)

Authenticated company routes:

- `POST /api/v1/company/expenses` — employee submits a claim for the current month.
- `GET /api/v1/company/expenses/calendar?month=YYYY-MM` — employee monthly calendar.
- `GET /api/v1/company/expenses/mine?month=YYYY-MM` — employee claim history.
- `POST /api/v1/company/expenses/:id/resubmit` — correct and resubmit a rejected current-month claim.
- `GET /api/v1/company/expenses/pending` — current approver's pending queue.
- `POST /api/v1/company/expenses/:id/review` — approve or reject at the current approval step.
- `POST /api/v1/company/expenses/policy` — Company Admin configures designation rates, effective date and approval chain.
- `GET /api/v1/company/expenses/summary?month=YYYY-MM` — Company Admin consolidated monthly report.

Claim creation JSON uses `expenseDate` (`YYYY-MM-DD`), `category`, `dutyType`, `amount`, and optional `stations`, `startStation`, `endStation`, `kilometers`, `fare`, `description`, and `receiptObjectKey`.
