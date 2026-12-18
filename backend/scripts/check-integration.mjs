import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const project = path.resolve(root, '..');
const failures = [];
const passes = [];
const check = (condition, message) => (condition ? passes : failures).push(message);
const read = (file) => fs.readFileSync(path.join(project, file), 'utf8');

function walk(dir, ext, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, ext, out);
    else if (entry.isFile() && entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

const appModule = read('backend/src/modules/app.module.ts');
const moduleImports = [...appModule.matchAll(/from\s+['"](\.\/[^'"]+)['"]/g)].map((m) => m[1]);
for (const spec of moduleImports) {
  const base = path.resolve(root, 'src/modules', spec);
  check(fs.existsSync(`${base}.ts`) || fs.existsSync(path.join(base, 'index.ts')), `AppModule import resolves: ${spec}`);
}
check(appModule.includes('ExpensesModule'), 'ExpensesModule is registered in AppModule');
check(appModule.includes('FieldOperationsModule'), 'FieldOperationsModule is registered in AppModule');
check(appModule.includes('DoctorsModule'), 'DoctorsModule is registered in AppModule');
check(appModule.includes('CompaniesModule') && appModule.includes('AuthModule'), 'Company and authentication modules are registered');

const backendFiles = walk(path.join(root, 'src'), '.ts');
for (const file of backendFiles) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const target = path.resolve(path.dirname(file), match[1]);
    check(fs.existsSync(`${target}.ts`) || fs.existsSync(path.join(target, 'index.ts')), `Backend relative import resolves: ${path.relative(root, file)} -> ${match[1]}`);
  }
}

const mobileFiles = walk(path.join(project, 'mobile/lib'), '.dart');
for (const file of mobileFiles) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/import\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const target = path.resolve(path.dirname(file), match[1]);
    check(fs.existsSync(target), `Flutter relative import resolves: ${path.relative(project, file)} -> ${match[1]}`);
  }
}

const controllers = [
  'backend/src/modules/auth/auth.controller.ts',
  'backend/src/modules/companies/companies.controller.ts',
  'backend/src/modules/doctors/doctors.controller.ts',
  'backend/src/modules/field-operations/field-operations.controller.ts',
  'backend/src/modules/expenses/expenses.controller.ts',
].map(read).join('\n');
const requiredRoutes = [
  "@Controller('auth')", "@Post('login')", "@Get('me')",
  "@Post('company-applications')", "@Controller()",
  "@Controller('company/doctors')", "@Post(':id/visits')",
  "@Controller('company/field')", "@Post('attendance/check-in')", "@Post('attendance/check-out')", "@Post('daily-plan')",
  "@Controller('company/expenses')", "@Get('calendar')", "@Get('mine')", "@Post(':id/review')",
];
for (const route of requiredRoutes) check(controllers.includes(route), `API route declaration exists: ${route}`);

const schema = read('backend/prisma/schema.prisma');
const requiredModels = ['Company','User','Membership','EmployeeProfile','EmployeeAssignment','Region','Area','Territory','Doctor','DoctorAssignment','DoctorVisit','Attendance','DailyPlan','DailyReport','ExpensePolicy','Expense','ExpenseReview'];
for (const model of requiredModels) check(new RegExp(`model\\s+${model}\\s*\\{`).test(schema), `Prisma model exists: ${model}`);

const mobileApis = [
  'mobile/lib/core/network/auth_api.dart',
  'mobile/lib/features/doctors/doctor_api.dart',
  'mobile/lib/features/field_operations/field_operations_api.dart',
  'mobile/lib/features/expenses/expenses_api.dart',
].map((f) => read(f)).join('\n');
check((mobileApis.match(/http:\/\/10\.0\.2\.2:3000\/api\/v1/g) || []).length >= 4, 'All Android API clients use the same emulator API base URL');
check(mobileApis.includes('/company/doctors') && mobileApis.includes("'/company/field/today'") && mobileApis.includes("'/company/expenses/calendar'"), 'Android clients reference implemented backend module routes');
check(fs.existsSync(path.join(root, 'prisma/migrations/migration_lock.toml')), 'Prisma migration lock file exists');
check(read('backend/src/modules/doctors/doctors.service.ts').includes('Company Admin must assign a new doctor to an active MR'), 'Company Admin doctor creation requires an active MR assignment');
check(fs.existsSync(path.join(root, 'prisma/migrations/20261215000500_expense_management/migration.sql')), 'Expense management migration exists');

console.log(`PharmaPulse integration checks: ${passes.length} passed, ${failures.length} failed.`);
for (const item of failures) console.error(`FAIL  ${item}`);
if (failures.length) process.exitCode = 1;
