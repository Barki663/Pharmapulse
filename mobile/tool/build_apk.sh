#!/usr/bin/env bash
# Builds a release APK. Usage: API_BASE_URL=https://your-api.example.com/api/v1 ./tool/build_apk.sh
# Requires Flutter (stable) and the Android SDK. Run from the mobile/ directory.
set -euo pipefail
cd "$(dirname "$0")/.."

API_BASE_URL="${API_BASE_URL:-http://10.0.2.2:3000/api/v1}"

# 1. Generate the Android wrapper once (the repo ships only Dart sources).
if [ ! -d android ]; then
  flutter create --platforms=android --project-name pharmapulse --org com.pharmapulse .
fi

MANIFEST=android/app/src/main/AndroidManifest.xml

# 2. Release builds need INTERNET declared in the main manifest (flutter create only adds it for debug).
if ! grep -q 'android.permission.INTERNET' "$MANIFEST"; then
  sed -i 's#<application#<uses-permission android:name="android.permission.INTERNET"/>\n    <application#' "$MANIFEST"
fi

# 2b. Location permissions for GPS attendance.
for perm in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do
  if ! grep -q "android.permission.$perm" "$MANIFEST"; then
    sed -i "s#<application#<uses-permission android:name=\"android.permission.$perm\"/>\n    <application#" "$MANIFEST"
  fi
done

# 3. Allow plain http only when the API URL is http (e.g. a LAN test server). Use https in production.
if [[ "$API_BASE_URL" == http://* ]] && ! grep -q usesCleartextTraffic "$MANIFEST"; then
  sed -i 's#<application#<application android:usesCleartextTraffic="true"#' "$MANIFEST"
fi

# 4. flutter_secure_storage needs minSdk 23 or higher.
for f in android/app/build.gradle.kts android/app/build.gradle; do
  [ -f "$f" ] || continue
  sed -i -E 's/minSdk = flutter\.minSdkVersion/minSdk = 23/; s/minSdkVersion flutter\.minSdkVersion/minSdkVersion 23/' "$f"
done

flutter pub get
flutter build apk --release --dart-define=API_BASE_URL="$API_BASE_URL"
echo "APK: $(pwd)/build/app/outputs/flutter-apk/app-release.apk"
