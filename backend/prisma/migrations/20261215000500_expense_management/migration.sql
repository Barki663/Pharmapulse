CREATE TYPE "ExpenseCategory" AS ENUM ('FUEL_TRANSPORT','FOOD','HOTEL_ACCOMMODATION','OTHER');
CREATE TYPE "ExpenseDutyType" AS ENUM ('LOCAL','OUTSTATION');
CREATE TYPE "ExpenseStatus" AS ENUM ('PENDING','APPROVED','REJECTED');

CREATE TABLE "ExpensePolicy" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "designation" "MembershipRole" NOT NULL,
  "localDailyAllowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "outstationExtraAllowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "perKmRate" DECIMAL(12,4) NOT NULL DEFAULT 0,
  "approverRoles" TEXT[] NOT NULL,
  "effectiveFrom" DATE NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExpensePolicy_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ExpensePolicy_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ExpensePolicy_companyId_designation_effectiveFrom_key" ON "ExpensePolicy"("companyId","designation","effectiveFrom");
CREATE INDEX "ExpensePolicy_companyId_designation_effectiveFrom_idx" ON "ExpensePolicy"("companyId","designation","effectiveFrom");

CREATE TABLE "Expense" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "personId" UUID NOT NULL,
  "submittedByUserId" UUID NOT NULL,
  "expenseDate" DATE NOT NULL,
  "category" "ExpenseCategory" NOT NULL,
  "dutyType" "ExpenseDutyType" NOT NULL DEFAULT 'LOCAL',
  "amount" DECIMAL(12,2) NOT NULL,
  "stations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "startStation" TEXT,
  "endStation" TEXT,
  "kilometers" DECIMAL(10,2),
  "fare" DECIMAL(12,2),
  "description" TEXT,
  "receiptObjectKey" TEXT,
  "localAllowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "outstationAllowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "mileageAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "totalClaim" DECIMAL(12,2) NOT NULL,
  "status" "ExpenseStatus" NOT NULL DEFAULT 'PENDING',
  "currentApprovalRole" TEXT,
  "approvalStep" INTEGER NOT NULL DEFAULT 0,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Expense_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Expense_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Expense_personId_fkey" FOREIGN KEY ("personId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Expense_submittedByUserId_fkey" FOREIGN KEY ("submittedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "Expense_companyId_expenseDate_status_idx" ON "Expense"("companyId","expenseDate","status");
CREATE INDEX "Expense_companyId_personId_expenseDate_idx" ON "Expense"("companyId","personId","expenseDate");
CREATE INDEX "Expense_companyId_currentApprovalRole_status_idx" ON "Expense"("companyId","currentApprovalRole","status");

CREATE TABLE "ExpenseReview" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "expenseId" UUID NOT NULL,
  "reviewerUserId" UUID NOT NULL,
  "reviewerRole" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "note" TEXT,
  "step" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExpenseReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ExpenseReview_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ExpenseReview_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ExpenseReview_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ExpenseReview_companyId_expenseId_createdAt_idx" ON "ExpenseReview"("companyId","expenseId","createdAt");
