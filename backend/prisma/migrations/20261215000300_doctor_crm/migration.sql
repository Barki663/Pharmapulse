CREATE TYPE "DoctorPotential" AS ENUM ('A', 'B', 'C');
CREATE TYPE "DoctorVisitStatus" AS ENUM ('COMPLETED', 'CANCELLED');
ALTER TABLE "Company" ADD COLUMN "doctorSequence" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "Doctor" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "doctorCode" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "specialty" TEXT NOT NULL,
  "clinicName" TEXT,
  "hospitalName" TEXT,
  "address" TEXT,
  "city" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "potential" "DoctorPotential" NOT NULL DEFAULT 'C',
  "visitFrequency" TEXT,
  "professionalNotes" TEXT,
  "duplicateFlag" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Doctor_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Doctor_companyId_doctorCode_key" ON "Doctor"("companyId", "doctorCode");
CREATE UNIQUE INDEX "Doctor_id_companyId_key" ON "Doctor"("id", "companyId");
CREATE INDEX "Doctor_companyId_fullName_idx" ON "Doctor"("companyId", "fullName");
CREATE INDEX "Doctor_companyId_specialty_potential_idx" ON "Doctor"("companyId", "specialty", "potential");
ALTER TABLE "Doctor" ADD CONSTRAINT "Doctor_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "DoctorAssignment" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "doctorId" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "regionId" UUID,
  "areaId" UUID,
  "territoryId" UUID,
  "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endsAt" TIMESTAMP(3),
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DoctorAssignment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DoctorAssignment_companyId_personId_endsAt_idx" ON "DoctorAssignment"("companyId", "personId", "endsAt");
CREATE INDEX "DoctorAssignment_companyId_doctorId_startsAt_idx" ON "DoctorAssignment"("companyId", "doctorId", "startsAt");
CREATE UNIQUE INDEX "DoctorAssignment_one_active_per_doctor" ON "DoctorAssignment"("companyId", "doctorId") WHERE "endsAt" IS NULL;
ALTER TABLE "DoctorAssignment" ADD CONSTRAINT "DoctorAssignment_doctorId_companyId_fkey" FOREIGN KEY ("doctorId", "companyId") REFERENCES "Doctor"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorAssignment" ADD CONSTRAINT "DoctorAssignment_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorAssignment" ADD CONSTRAINT "DoctorAssignment_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorAssignment" ADD CONSTRAINT "DoctorAssignment_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorAssignment" ADD CONSTRAINT "DoctorAssignment_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "DoctorVisit" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "doctorId" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "territoryId" UUID,
  "visitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "durationMinutes" INTEGER,
  "summary" TEXT,
  "nextVisitAt" TIMESTAMP(3),
  "status" "DoctorVisitStatus" NOT NULL DEFAULT 'COMPLETED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DoctorVisit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DoctorVisit_companyId_doctorId_visitedAt_idx" ON "DoctorVisit"("companyId", "doctorId", "visitedAt");
CREATE INDEX "DoctorVisit_companyId_personId_visitedAt_idx" ON "DoctorVisit"("companyId", "personId", "visitedAt");
ALTER TABLE "DoctorVisit" ADD CONSTRAINT "DoctorVisit_doctorId_companyId_fkey" FOREIGN KEY ("doctorId", "companyId") REFERENCES "Doctor"("id", "companyId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorVisit" ADD CONSTRAINT "DoctorVisit_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorVisit" ADD CONSTRAINT "DoctorVisit_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
