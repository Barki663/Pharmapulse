CREATE TABLE "Region" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "managerUserId" UUID,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Area" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "regionId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "managerUserId" UUID,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Area_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Territory" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "regionId" UUID NOT NULL,
  "areaId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Territory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Region_companyId_name_key" ON "Region"("companyId", "name");
CREATE UNIQUE INDEX "Region_companyId_code_key" ON "Region"("companyId", "code");
CREATE INDEX "Region_companyId_isActive_idx" ON "Region"("companyId", "isActive");
CREATE UNIQUE INDEX "Area_companyId_regionId_name_key" ON "Area"("companyId", "regionId", "name");
CREATE UNIQUE INDEX "Area_companyId_code_key" ON "Area"("companyId", "code");
CREATE INDEX "Area_companyId_regionId_isActive_idx" ON "Area"("companyId", "regionId", "isActive");
CREATE UNIQUE INDEX "Territory_companyId_areaId_name_key" ON "Territory"("companyId", "areaId", "name");
CREATE UNIQUE INDEX "Territory_companyId_code_key" ON "Territory"("companyId", "code");
CREATE INDEX "Territory_companyId_regionId_areaId_isActive_idx" ON "Territory"("companyId", "regionId", "areaId", "isActive");
CREATE INDEX "EmployeeAssignment_companyId_regionId_areaId_territoryId_idx" ON "EmployeeAssignment"("companyId", "regionId", "areaId", "territoryId");
ALTER TABLE "Region" ADD CONSTRAINT "Region_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Area" ADD CONSTRAINT "Area_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Area" ADD CONSTRAINT "Area_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Territory" ADD CONSTRAINT "Territory_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Territory" ADD CONSTRAINT "Territory_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Territory" ADD CONSTRAINT "Territory_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeAssignment" ADD COLUMN "regionId" UUID;
ALTER TABLE "EmployeeAssignment" ADD COLUMN "areaId" UUID;
ALTER TABLE "EmployeeAssignment" ALTER COLUMN "territoryId" TYPE UUID
USING CASE WHEN "territoryId" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN "territoryId"::uuid ELSE NULL END;
ALTER TABLE "EmployeeAssignment" ADD CONSTRAINT "EmployeeAssignment_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeAssignment" ADD CONSTRAINT "EmployeeAssignment_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeAssignment" ADD CONSTRAINT "EmployeeAssignment_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
