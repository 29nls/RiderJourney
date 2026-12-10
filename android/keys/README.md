# Release signing keystore (gitignored — never commit)

This folder holds the Android **release** signing key:

- `release.keystore` — RSA 4096, validity 10,000 days, alias `riderjourney-release`
- `keystore.properties` — `storePassword`, `keyPassword`, `keyAlias`, `storeFile=../keys/release.keystore`

`app/build.gradle.kts` reads `keys/keystore.properties` and **fails the
release build** if it is missing, so an unsigned release can never ship
by accident.

## Backup (mandatory)

- Copy `release.keystore` + `keystore.properties` to at least two private
  locations (password manager / encrypted backup). Losing this key means
  you can never publish an update under the same applicationId again;
  Google Play will reject every future upload signed with a different key.
- Never put either file in git, chat, or ticketing systems. `.gitignore`
  already excludes `keys/`.

## Regenerate from scratch (new key — only before first release)

```bash
keytool -genkeypair \
  -keystore keys/release.keystore \
  -alias riderjourney-release -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=RiderJourney, O=RiderJourney, C=ID"
```

Then write `keys/keystore.properties` with matching passwords
(PKCS12 requires store and key passwords to be identical).
