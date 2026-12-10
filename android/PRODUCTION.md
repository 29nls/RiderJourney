# RiderJourney Android — production build

## Status

Release build is wired and verified locally:

- Signing: `keys/keystore.properties` + `keys/release.keystore` (gitignored).
  Missing or wrong key fails the release build on purpose — see [keys/README.md](keys/README.md).
- `release`: R8 minify + resource shrink ON, network config `src/release/`
  (cleartext denied, system trust anchors only).
- `debug`: emulator loopback (`10.0.2.2`) cleartext allowed, unchanged.
- Verified: `:app:assembleRelease :app:bundleRelease testDebugUnitTest`
  — BUILD SUCCESSFUL, 59/59 unit tests passed, APK sig v2 verified,
  AAB signed. Sizes at verification: APK 96MB, AAB 45MB.

## Build

```bash
cd android
./gradlew :app:assembleRelease :app:bundleRelease testDebugUnitTest
# -> app/build/outputs/apk/release/app-release.apk
# -> app/build/outputs/bundle/release/app-release.aab   (upload this to Play)
```

JDK: `gradle.properties` pins JDK 21 (`org.gradle.java.home`); JDK 25 fails
on AGP 8.11. SDK: `local.properties` -> `~/Android/Sdk`
(platforms;android-36, build-tools;35.0.0).

## BEFORE any public release — blockers

1. **API URL.** Release currently defaults to `http://127.0.0.1:3001`
   (no public domain yet). Set the real HTTPS origin before submission:

   ```bash
   export RJ_API_BASE_URL_RELEASE=https://api.<domain>
   ./gradlew :app:assembleRelease :app:bundleRelease
   ```

   `API_BASE_URL` is the host root; endpoint paths already carry `v1/`.
   WebSocket realtime (`/v1/realtime`) derives ws/wss from it automatically.
   Do not ship a loopback URL in a store build — every install would fail to connect.

2. **Backend auth mode.** Backend production currently runs
   `NODE_ENV=production` with an *internal* OIDC issuer
   (`http://keycloak:8080/...`). The app's email/password flow
   (`/v1/auth/login`) returns 401 against that backend by design.
   Pick one before launch:
   - Public OIDC: expose Keycloak (`https://auth.<domain>`), set
     `OIDC_ISSUER`/`OIDC_JWKS_URL` to public URLs — app auth screens then
     need the OIDC browser flow, which the app does not have yet; or
   - Local auth: `AUTH_MODE=local` with `NODE_ENV=development`
     (backend refuses local auth under `NODE_ENV=production`).
   See `ops/DEPLOY.md`.

3. **Voice + map config.** `FEATURE_VOICE=false` on the backend and
   `RJ_MAP_STYLE_URL` empty in the app. Voice/map features stay inert
   until configured (`RJ_MAP_STYLE_URL`, LiveKit URL/keys, voice profile).

4. **No emulator/Play-device run yet.** Connected tests
   (`androidTest`) were not executed here (no `/dev/kvm`, no device).
   Run on a real device/emulator before submission:
   `./gradlew connectedDebugAndroidTest`.

5. **Versioning.** `versionCode=1`, `versionName=0.1.0`. Bump both per
   store submission; Play requires `versionCode` to strictly increase.

6. **Keystore backup.** `keys/release.keystore` + `keys/keystore.properties`
   to two private locations. Losing them = new applicationId forever.
