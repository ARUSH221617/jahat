# 07. Replication & New Application Template Guide

This guide provides step-by-step instructions for copying `jahat` as a base template to create a new application while preserving the core architecture, offline caching, routing, state management, and notification setup.

---

## Step 1: Copy and Rename Core Files

1. **Duplicate Workspace Directory:**
   Copy the `jahat_app` repository directory to your new application project name (e.g. `new_app`).

2. **Update `pubspec.yaml`:**
   ```yaml
   name: new_app
   description: "Description of your new project"
   ```

3. **Batch Replace Imports in `lib/` and `test/`:**
   Replace all occurrences of `package:jahat/` with `package:new_app/`.

---

## Step 2: Configure Android & iOS Identifiers

### 1. Android Configuration (`android/app/build.gradle.kts`)
Update the application ID and namespace:
```kotlin
android {
    namespace = "com.yourdomain.new_app"
    defaultConfig {
        applicationId = "com.yourdomain.new_app"
    }
}
```

### 2. Move Android `MainActivity.kt`
Move `MainActivity.kt` to match your package directory structure:
`android/app/src/main/kotlin/com/yourdomain/new_app/MainActivity.kt`

```kotlin
package com.yourdomain.new_app

import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity()
```

### 3. Update Android Manifest (`AndroidManifest.xml`)
- Set application label: `android:label="new_app"`
- Set launcher icon resource reference: `android:icon="@mipmap/ic_launcher"`
- Update deep link host filter:
  ```xml
  <data android:scheme="yourcustomscheme" android:host="new_app" android:pathPrefix="/" />
  ```

### 4. Update Firebase (`google-services.json`)
Replace `android/app/google-services.json` with the new project's configuration file generated from Firebase Console. Ensure `package_name` matches your new `applicationId`.

---

## Step 3: Configure Environment Variables

Update the `.env` file at the root of the project:

```env
API_BASE_URL=https://api.yourdomain.com/v1
XOR_CIPHER_KEY=your_secret_xor_key_here
ENABLE_LOGGING=true
```

---

## Step 4: Customize Database Schema & DAOs

1. **Database Version & File Name (`lib/services/database_service.dart`):**
   ```dart
   static const String _dbName = 'new_app_database.db';
   static const int _dbVersion = 1;
   ```

2. **Define New DAOs (`lib/services/database/`):**
   Create DAOs inheriting from `BaseDao` for your application's domain entities (e.g. `product_dao.dart`, `order_dao.dart`).

---

## Step 5: Configure Navigation & Deep Linking Guard

1. **Update Router Defaults (`lib/config/routes/app_routes.dart`):**
   Define your screen routes and default path bindings.

2. **Update Deep Linking Filter (`lib/hooks/configurators/use_deep_linking.dart`):**
   ```dart
   if (uriObj.scheme != 'yourcustomscheme' || uriObj.host != 'new_app') {
     AppLogger.log.w('[DeepLink] Unsupported scheme or host: $uriObj');
     return;
   }
   ```

---

## Step 6: Verify and Run Build

Run the Flutter verification sequence to ensure clean compilation:

```powershell
flutter clean
flutter pub get
flutter test
flutter run
```
