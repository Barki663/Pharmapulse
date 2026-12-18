CREATE TYPE "PlatformRole" AS ENUM ('SUPER_ADMIN', 'SUPPORT_STAFF');
CREATE TYPE "CompanyStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED');
CREATE TYPE "MembershipRole" AS ENUM ('COMPANY_ADMIN', 'RSM', 'ASM', 'MR');
CREATE TYPE "MembershipStatus" AS ENUM ('INVITED', 'ACTIVE', 'DEACTIVATED');
CREATE TYPE "ApplicationStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED');
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED');
CREATE TYPE "PaymentStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED');
CREATE TYPE "PackageDuration" AS ENUM ('FOURTEEN_DAY_TRIAL', 'THREE_MONTHS', 'SIX_MONTHS', 'TWELVE_MONTHS');

CREATE TABLE "Company" (
  "id" UUID NOT NULL,
  "legalName" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "registrationNo" TEXT,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "status" "CompanyStatus" NOT NULL DEFAULT 'PENDING',
  "timezone" TEXT NOT NULL DEFAULT 'Asia/Karachi',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "User" (
  "id" UUID NOT NULL,
  "fullName" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "passwordHash" TEXT NOT NULL,
  "platformRole" "PlatformRole",
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Membership" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "role" "MembershipRole" NOT NULL,
  "status" "MembershipStatus" NOT NULL DEFAULT 'INVITED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EmployeeProfile" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "employeeCode" TEXT NOT NULL,
  "designation" "MembershipRole" NOT NULL,
  "preferredLang" TEXT NOT NULL DEFAULT 'en',
  "theme" TEXT NOT NULL DEFAULT 'system',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmployeeProfile_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EmployeeAssignment" (
  "id" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "employeeCode" TEXT NOT NULL,
  "territoryId" TEXT,
  "managerId" UUID,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmployeeAssignment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CompanyApplication" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "status" "ApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
  "submittedData" JSONB NOT NULL,
  "documentKeys" TEXT[] NOT NULL,
  "reviewNotes" TEXT,
  "reviewedById" UUID,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  CONSTRAINT "CompanyApplication_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Subscription" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "status" "SubscriptionStatus" NOT NULL,
  "duration" "PackageDuration" NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'PKR',
  "activatedBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Payment" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "subscriptionId" UUID,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'PKR',
  "method" TEXT NOT NULL,
  "transactionRef" TEXT,
  "proofObjectKey" TEXT,
  "status" "PaymentStatus" NOT NULL DEFAULT 'SUBMITTED',
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" UUID,
  "reviewNote" TEXT,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AuditEvent" (
  "id" UUID NOT NULL,
  "companyId" UUID,
  "actorUserId" UUID,
  "action" TEXT NOT NULL,
  "resource" TEXT NOT NULL,
  "resourceId" TEXT,
  "reason" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "Membership_userId_companyId_key" ON "Membership"("userId", "companyId");
CREATE INDEX "Company_status_createdAt_idx" ON "Company"("status", "createdAt");
CREATE INDEX "User_platformRole_isActive_idx" ON "User"("platformRole", "isActive");
CREATE INDEX "Membership_companyId_role_status_idx" ON "Membership"("companyId", "role", "status");
CREATE UNIQUE INDEX "EmployeeProfile_userId_key" ON "EmployeeProfile"("userId");
CREATE INDEX "EmployeeProfile_employeeCode_idx" ON "EmployeeProfile"("employeeCode");
CREATE INDEX "EmployeeAssignment_companyId_employeeCode_startsAt_endsAt_idx" ON "EmployeeAssignment"("companyId", "employeeCode", "startsAt", "endsAt");
CREATE INDEX "EmployeeAssignment_companyId_territoryId_idx" ON "EmployeeAssignment"("companyId", "territoryId");
CREATE UNIQUE INDEX "CompanyApplication_companyId_key" ON "CompanyApplication"("companyId");
CREATE INDEX "CompanyApplication_status_submittedAt_idx" ON "CompanyApplication"("status", "submittedAt");
CREATE INDEX "Subscription_companyId_status_endsAt_idx" ON "Subscription"("companyId", "status", "endsAt");
CREATE INDEX "Payment_companyId_status_submittedAt_idx" ON "Payment"("companyId", "status", "submittedAt");
CREATE INDEX "AuditEvent_companyId_createdAt_idx" ON "AuditEvent"("companyId", "createdAt");
CREATE INDEX "AuditEvent_actorUserId_createdAt_idx" ON "AuditEvent"("actorUserId", "createdAt");

ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeAssignment" ADD CONSTRAINT "EmployeeAssignment_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyApplication" ADD CONSTRAINT "CompanyApplication_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
