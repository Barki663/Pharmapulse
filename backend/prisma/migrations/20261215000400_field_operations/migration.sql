CREATE TYPE "AttendanceStatus" AS ENUM ('CHECKED_IN', 'CHECKED_OUT', 'REVIEW_REQUIRED');
CREATE TYPE "VerificationStatus" AS ENUM ('VERIFIED', 'PENDING_REVIEW', 'FLAGGED');
CREATE TYPE "DailyPlanStatus" AS ENUM ('DRAFT', 'SUBMITTED');

ALTER TABLE "DoctorVisit"
  ADD COLUMN "latitude" DECIMAL(10,7),
  ADD COLUMN "longitude" DECIMAL(10,7),
  ADD COLUMN "gpsAccuracyMeters" DECIMAL(8,2),
  ADD COLUMN "clientMutationId" TEXT,
  ADD COLUMN "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'VERIFIED';
CREATE UNIQUE INDEX "DoctorVisit_companyId_clientMutationId_key" ON "DoctorVisit"("companyId", "clientMutationId");
ALTER TABLE "DoctorVisit" ADD CONSTRAINT "DoctorVisit_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Attendance" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "territoryId" UUID,
  "workDate" DATE NOT NULL,
  "status" "AttendanceStatus" NOT NULL DEFAULT 'CHECKED_IN',
  "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'VERIFIED',
  "checkInAt" TIMESTAMP(3) NOT NULL,
  "checkInLatitude" DECIMAL(10,7) NOT NULL,
  "checkInLongitude" DECIMAL(10,7) NOT NULL,
  "checkInAccuracyMeters" DECIMAL(8,2),
  "checkInSelfieKey" TEXT NOT NULL,
  "checkInClientMutationId" TEXT,
  "checkOutAt" TIMESTAMP(3),
  "checkOutLatitude" DECIMAL(10,7),
  "checkOutLongitude" DECIMAL(10,7),
  "checkOutAccuracyMeters" DECIMAL(8,2),
  "checkOutSelfieKey" TEXT,
  "checkOutClientMutationId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Attendance_companyId_personId_workDate_key" ON "Attendance"("companyId", "personId", "workDate");
CREATE UNIQUE INDEX "Attendance_checkInClientMutationId_key" ON "Attendance"("checkInClientMutationId");
CREATE UNIQUE INDEX "Attendance_checkOutClientMutationId_key" ON "Attendance"("checkOutClientMutationId");
CREATE INDEX "Attendance_companyId_workDate_status_idx" ON "Attendance"("companyId", "workDate", "status");
CREATE INDEX "Attendance_companyId_personId_workDate_idx" ON "Attendance"("companyId", "personId", "workDate");
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "DailyPlan" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "territoryId" UUID,
  "workDate" DATE NOT NULL,
  "plannedDoctorIds" TEXT[] NOT NULL,
  "plannedChemistCount" INTEGER NOT NULL DEFAULT 0,
  "plannedNewDoctorCount" INTEGER NOT NULL DEFAULT 0,
  "routeNotes" TEXT,
  "status" "DailyPlanStatus" NOT NULL DEFAULT 'DRAFT',
  "submittedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DailyPlan_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DailyPlan_companyId_personId_workDate_key" ON "DailyPlan"("companyId", "personId", "workDate");
CREATE INDEX "DailyPlan_companyId_workDate_status_idx" ON "DailyPlan"("companyId", "workDate", "status");
ALTER TABLE "DailyPlan" ADD CONSTRAINT "DailyPlan_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyPlan" ADD CONSTRAINT "DailyPlan_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyPlan" ADD CONSTRAINT "DailyPlan_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "DailyReport" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "workDate" DATE NOT NULL,
  "attendanceId" UUID,
  "reportData" JSONB NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DailyReport_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DailyReport_attendanceId_key" ON "DailyReport"("attendanceId");
CREATE UNIQUE INDEX "DailyReport_companyId_personId_workDate_key" ON "DailyReport"("companyId", "personId", "workDate");
CREATE INDEX "DailyReport_companyId_workDate_idx" ON "DailyReport"("companyId", "workDate");
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "Attendance"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TYPE "DailyReportStatus" AS ENUM ('PENDING_ASM', 'PENDING_RSM', 'PENDING_ADMIN', 'APPROVED', 'REJECTED');
CREATE TYPE "DailyReportDecision" AS ENUM ('APPROVED', 'REJECTED');
ALTER TABLE "DailyReport" ADD COLUMN "status" "DailyReportStatus" NOT NULL DEFAULT 'PENDING_ASM';
CREATE TABLE "DailyReportReview" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "dailyReportId" UUID NOT NULL,
  "reviewerUserId" UUID NOT NULL,
  "decision" "DailyReportDecision" NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DailyReportReview_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DailyReportReview_companyId_dailyReportId_createdAt_idx" ON "DailyReportReview"("companyId", "dailyReportId", "createdAt");
CREATE INDEX "DailyReportReview_reviewerUserId_createdAt_idx" ON "DailyReportReview"("reviewerUserId", "createdAt");
ALTER TABLE "DailyReportReview" ADD CONSTRAINT "DailyReportReview_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyReportReview" ADD CONSTRAINT "DailyReportReview_dailyReportId_fkey" FOREIGN KEY ("dailyReportId") REFERENCES "DailyReport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyReportReview" ADD CONSTRAINT "DailyReportReview_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
