# Building the PharmaPulse APK

## Option A — GitHub (no installs)
1. Create a private GitHub repository and upload this whole project (the `.github` folder must be at the repo root).
2. Open **Actions → Build Android APK → Run workflow**, enter your backend URL (ending in `/api/v1`), run it.
3. When it finishes (about 5–10 minutes), open the run and download the **pharmapulse-apk** artifact. Unzip it, send `app-release.apk` to the phone and install it (allow "install unknown apps").

## Option B — your own computer
Install Flutter (stable) and Android Studio, then from `mobile/`:
`API_BASE_URL=https://your-api.example.com/api/v1 ./tool/build_apk.sh`
Output: `mobile/build/app/outputs/flutter-apk/app-release.apk`

## Important
- The phone must be able to reach the backend. `10.0.2.2` only works in the Android emulator. A real phone needs a hosted backend (https URL) or your PC's LAN address.
- The APK is signed with the debug key, which is fine for internal testing. A Play Store release needs your own keystore.
- The Dart code has never been compiled. If the build fails, the log will show the first compile error; send it and it will be fixed.
