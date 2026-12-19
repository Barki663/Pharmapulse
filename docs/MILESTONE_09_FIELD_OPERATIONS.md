# Milestone 09 — Field Operations, Attendance and DAR

This milestone adds the backend data model and API foundation for daily plans, GPS-linked attendance, GPS-linked doctor visits, daily activity report generation and hierarchical DAR review.

## API routes

All routes require an authenticated active company membership and are mounted under `/api/v1`.

### Field employee routes (MR, ASM, RSM)
- `GET /company/field/today` — today's local work date, attendance, daily plan, DAR and doctor visits.
- `POST /company/field/daily-plan` — save and submit today's plan. Body: `plannedDoctorIds` (company doctor UUIDs), optional `plannedChemistCount`, `plannedNewDoctorCount`, `routeNotes`, and `submit`.
- `POST /company/field/attendance/check-in` — records GPS, accuracy, private selfie object key and optional offline-sync metadata.
- `POST /company/field/attendance/check-out` — records evening GPS/selfie and generates or refreshes the DAR.
- `GET /company/field/daily-report?date=YYYY-MM-DD` — employee's own report.
- `POST /company/field/daily-report/resubmit` — employee resubmits a rejected report with correction notes and/or tomorrow plan; optional `workDate` supports an earlier rejected date.

### Management routes
- `GET /company/field/daily-reports?date=YYYY-MM-DD` — role-scoped DAR list. MR sees own reports, ASM sees reports in assigned areas, RSM sees reports in assigned regions, and Company Admin sees company reports.
- `POST /company/field/daily-reports/:id/review` — body `{ "decision": "APPROVED" | "REJECTED", "note": "optional" }`. Review progression is MR -> ASM -> RSM -> Company Admin. Rejections are retained in review history and the employee can resubmit.

### GPS doctor visits
`POST /company/doctors/:id/visits` now requires `latitude` and `longitude`; optional `accuracyMeters`, `clientMutationId`, and `offlineSync` support location evidence and idempotent sync. Offline visits must include their original `visitedAt` and a client mutation UUID.

## Data and controls
- One attendance record per employee/person and local work date.
- Check-in and checkout GPS coordinates, reported accuracy, timestamps and private selfie object-key references are stored separately.
- No continuous background location tracking is implemented; location is recorded only at check-in, checkout and submitted doctor visits.
- GPS accuracy worse than 100 metres and offline-synced events are marked `PENDING_REVIEW`, not automatically treated as misconduct.
- Offline check-in/out sync requires original event timestamp and a client mutation UUID. The server rejects future timestamps and events older than 30 days; duplicate client mutation IDs are idempotent.
- Daily plans are submitted once and locked after submission.
- DAR is generated on checkout from attendance, plan and visit data; it includes doctor coverage and plan-compliance summaries.
- Review actions are retained in `DailyReportReview` and `AuditEvent` records.
- Company timezone is used to derive the local work date and visit-day range.

## Not yet production-complete
- Android camera/selfie capture and liveness verification are not connected to the API.
- Private object-storage upload and signed media retrieval are not implemented. The API accepts storage object keys only; do not pass public URLs or raw local paths.
- Android GPS check-in/check-out is integrated in the Field Operations screen (geolocator); the build script adds location permissions. Not yet device-tested.
- A durable Android offline event queue and automatic background sync are not yet implemented. The API supports idempotent offline event ingestion, but the mobile client still needs local persistence/retry logic.
- Field visit UI for recording a doctor call is not yet integrated into this screen.
- DAR correction workflow currently allows resubmission notes/tomorrow plan; editing the underlying attendance and visit evidence remains restricted.
- OPS scoring, late/punctuality rules, geo-fence policies and manager analytics are separate follow-on work.

## Migration
`20261215000400_field_operations` adds attendance, daily plan, daily report and review tables, verification enums, GPS columns on doctor visits, and the territory relation. Run `prisma validate`, `prisma generate`, and apply migrations against a disposable PostgreSQL staging database before any production data is used.

## Update: selfie is optional for now
Since selfie capture/upload is not built, `selfieObjectKey` is optional on check-in and check-out. A record without a selfie reference is saved with `PENDING_REVIEW` verification (status `REVIEW_REQUIRED`) so managers can see it. Migration `20261216000100_attendance_selfie_optional` drops the NOT NULL on `checkInSelfieKey`. Once selfie upload exists, make it required again.
