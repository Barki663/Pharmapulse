# Milestone 06 — Doctor CRM foundation

## Included

- Company-scoped doctor profiles with generated codes (`DOC000001`, etc.). The sequence is allocated by an atomic company-row increment, avoiding count-based collisions under concurrent creation.
- Doctor details: name, specialty, clinic/hospital, address, city, contact details, A/B/C potential, visit frequency and professional notes.
- Possible duplicate warning based on same normalized name and specialty. It is a review flag, not an automatic merge.
- Assignment history by MR and territory. Reassignment closes the previous assignment and creates a new period; visit history is preserved.
- Visit records with visit date, duration, professional summary and optional next-visit date.
- Role-scoped reads: Company Admin company-wide; RSM region; ASM area; MR currently assigned doctors.
- Tenant-scoped doctor foreign keys for assignment and visit records.

## API routes

All routes below require a valid bearer token and an active company membership.

- `POST /company/doctors` — Company Admin creates and assigns a doctor; an MR can create for their own current territory. Only Company Admin may assign another MR.
- `GET /company/doctors?q=&potential=` — list/search within role scope.
- `POST /company/doctors/:id/reassign` — Company Admin reassigns to an active MR with an active territory.
- `GET /company/doctors/:id/assignment-history` — assignment timeline within the caller's scope.
- `POST /company/doctors/:id/visits` — currently assigned field employee records a visit.
- `GET /company/doctors/:id/visits` — visit history within the caller's scope.

## Important behavior and safeguards

- Doctor IDs are unique within a company, not globally meaningful outside it.
- Potential duplicate profiles are flagged for human review; records are not silently merged.
- Reassignment never rewrites prior assignments or visits.
- Patient-level data and confidential prescribing records are not part of this CRM.
- Database composite foreign keys prevent a doctor from being assigned or visited under another company's tenant ID.
- Current implementation assumes an MR's active EmployeeAssignment provides region, area and territory. It does not yet implement doctor import/bulk upload or doctor profile edit/archive endpoints.

## Migration

`20261215000300_doctor_crm` adds doctor profiles, assignment history, visit history, A/B/C potential, visit status, and the company doctor sequence counter. Apply after the existing migrations in a disposable PostgreSQL staging database first.

## Verification status

Source and migration files have been added. Runtime Prisma validation, migration execution, API integration tests and Android UI integration remain pending because dependencies and a PostgreSQL instance are not available in this working environment.

## Android integration

Added an initial Doctor CRM screen with server-backed list/search and a create-doctor form. It is reachable from the Android dashboard's Doctor CRM tile. This is a functional UI foundation; visit logging, profile editing, reassignment controls and richer profile detail screens remain follow-on implementation work within the complete-release scope.
