# Deploying the backend (so the APK can connect)

Recommended quick start: Render (Blueprint in `render.yaml`).

1. Push this project to a private GitHub repository.
2. Render dashboard → **New → Blueprint** → pick the repo → **Apply**. It creates the API (Docker) and a PostgreSQL database, generates the JWT secrets and runs migrations on every start.
3. When live you get a URL like `https://pharmapulse-api.onrender.com`. Your app's API address is that URL plus `/api/v1`.
4. Create the first Super Admin once, from your computer, using the database's **External Database URL** from Render:
   ```
   cd backend && npm install
   DATABASE_URL="<external url>" SUPER_ADMIN_NAME="Your Name" SUPER_ADMIN_EMAIL="you@example.com" SUPER_ADMIN_PASSWORD="a-long-password-12+" npm run db:seed:super-admin
   ```
5. Build the APK with GitHub Actions using `https://<your-service>.onrender.com/api/v1` as the backend URL.

Notes
- Render's free web service sleeps when idle (first request can take ~50 s) and the free database expires after 30 days. Use paid plans before real company data is entered.
- The health route path in `render.yaml` assumes `/api/v1/health`. If the health check fails, check `backend/src/modules/health` and adjust.
- Not yet compiled or tested. If the Docker build fails, the build log shows the first error.
