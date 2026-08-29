# 09. Troubleshooting & Common Pitfalls

This document summarizes known edge cases, build failures, configuration pitfalls, and diagnostic steps when building or replicating `jahat`.

---

## 1. Build & Asset Errors

### Error: `No file or variants found for asset: .env`
- **Cause:** `pubspec.yaml` specifies `.env` under assets, but no `.env` file exists at the root of the workspace directory.
- **Solution:** Create an empty `.env` or populate it from `.env.example`:
  ```powershell
  New-Item -ItemType File -Path ".env"
  ```

### Error: `AAPT: error: resource mipmap/jahat_icon not found`
- **Cause:** `AndroidManifest.xml` references `@mipmap/jahat_icon`, but the asset files in `android/app/src/main/res/mipmap-*` are named `alc_icon.png` or `ic_launcher.png`.
- **Solution:** Either point `android:icon` in `AndroidManifest.xml` to `@mipmap/alc_icon` or run `flutter_launcher_icons` to generate new density assets.

---

## 2. Deep Linking & Auth Routing Errors

### Symptom: Deep link opens the application but drops back to Login screen
- **Cause:** Host or scheme mismatch in `lib/hooks/configurators/use_deep_linking.dart`.
- **Solution:** Verify that scheme and host in code match the Android Manifest intent-filter exactly:
  ```dart
  // Must match <data android:scheme="arush" android:host="jahat" />
  if (uriObj.scheme != 'arush' || uriObj.host != 'jahat') {
    AppLogger.log.w('[DeepLink] Unsupported scheme or host: $uriObj');
    return;
  }
  ```

---

## 3. Database & Migration Pitfalls

### Symptom: `DatabaseException(no such table: ...)`
- **Cause:** A new DAO was added with a new table, but the Sqflite schema version was not bumped in `DatabaseService`.
- **Solution:** Increment `_dbVersion` in `lib/services/database_service.dart` and add an `execute()` migration statement inside `onUpgrade`.

### Symptom: `export-db.sh` exports 0 bytes or fails
- **Cause:** Package name or database name in `export-db.sh` does not match `applicationId` or internal SQLite file name.
- **Solution:** Ensure `PACKAGE_NAME='ir.arush.jahat'` and DB filename `databases/jahat_database.db` align between `export-db.sh` and `DatabaseService`.

---

## 4. Test Failure Matrix

| Failure Message | Common Cause | Resolution |
|---|---|---|
| `Required named parameter 'initializeXorCipher' must be provided` | Mock/Fake `StartupDependencies` constructor signature changed | Pass all required callbacks in test constructor |
| `Undefined name 'uriStr'` | Unused string variable inside refactored logger call | Replace `uriStr` with `uriObj` |
| `Bad state: No element` in Riverpod test | Reading non-existent provider state before initialization | Wrap test in `ProviderContainer` and initialize state |
