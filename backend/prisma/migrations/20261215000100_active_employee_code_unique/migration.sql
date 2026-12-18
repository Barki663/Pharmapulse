-- Employee codes may be reused only after the prior assignment has ended.
-- This partial unique index makes concurrent creation/replacement safe.
CREATE UNIQUE INDEX IF NOT EXISTS "EmployeeAssignment_active_employeeCode_key"
ON "EmployeeAssignment" ("employeeCode")
WHERE "endsAt" IS NULL;
