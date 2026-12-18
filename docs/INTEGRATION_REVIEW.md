# PharmaPulse integration review

## Scope reviewed

This review checks the source-level integration of authentication, company onboarding/management, territory hierarchy, Doctor CRM, field operations and expense management.

## Connected application modules

- NestJS `AppModule` registers database, health, companies, authentication, Doctor CRM, field operations and expenses modules.
- Flutter dashboard links to the Doctor CRM, Field Operations and Expense Management screens.
- Each mobile API client uses the shared Android emulator API base URL (`http://10.0.2.2:3000/api/v1`), overridable with `--dart-define=API_BASE_URL=...`.
- API routes used by the mobile clients are declared in the corresponding NestJS controllers.
- Prisma schema includes the company, identity, hierarchy, doctor, field-operation and expense models; migrations are present for these areas.

## Integration correction made

Doctor creation previously attempted to load an employee profile for Company Admin before assigning the doctor to an MR. Company Admin accounts do not have employee profiles, so this would fail. The service now requires Company Admin to select an active MR and verifies that MR has an active territory assignment. An MR can still add a doctor to their own territory.

## Checks run in this environment

- `node backend/scripts/check-integration.mjs`: 115 source integration checks passed.
- TypeScript transpile/syntax check: 33 backend TypeScript files, zero syntax diagnostics.
- ZIP archive integrity check passed.

## Checks not run

The environment did not have project dependencies installed. `npm install` timed out. Therefore the following are **not verified**:

- NestJS full type-check/build with generated Prisma Client.
- Prisma schema validation and actual PostgreSQL migrations.
- API integration tests against a running database.
- Flutter analyzer, widget tests, Android Gradle build or APK installation.
- Camera/selfie capture, GPS permissions, private image upload and durable offline sync on a physical Android device.

## Run locally

Backend:

```bash
cd backend
cp .env.example .env
# Set DATABASE_URL and a JWT_SECRET of at least 32 characters.
npm install
npm run db:generate
npm run db:validate
npm run check:integration
npm run build
```

Apply migrations only against a configured PostgreSQL database after reviewing the target database and backup status:

```bash
npx prisma migrate deploy
```

Android:

```bash
cd mobile
flutter pub get
flutter analyze
flutter test
flutter build apk --debug --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1
```

For a physical Android device, replace `10.0.2.2` with the reachable HTTPS/API host for the backend.
