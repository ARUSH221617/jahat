# 02. UI Structure & Navigation

This document explains the UI layout conventions, GoRouter navigation configuration, route protection guards, deep-linking integration, and responsive theme support in `jahat`.

---

## 1. Declarative Routing with GoRouter

Navigation is declared centrally in `lib/config/routes/app_routes.dart` and consumed via Riverpod's `routerProvider` in `lib/main.dart`.

### Router Provider & Route Guards (`lib/main.dart`)

```dart
final routerProvider = Provider((ref) {
  final authNotifier = ref.read(authStateProvider);

  return GoRouter(
    navigatorKey: rootNavigatorKey,
    initialLocation: authNotifier.isLoggedIn ? '/dashboard' : '/',
    refreshListenable: authNotifier, // Re-evaluates redirects on login state changes
    redirect: (context, state) {
      final isLoggedIn = authNotifier.isLoggedIn;
      final location = state.matchedLocation;

      // Unauthenticated users are redirected away from protected pages
      if (!isLoggedIn && location != '/' && location != '/login') {
        return '/';
      }

      // Authenticated users entering login/welcome are redirected to dashboard
      if (isLoggedIn && (location == '/' || location == '/login')) {
        return '/dashboard';
      }

      return null;
    },
    routes: routes,
  );
});
```

---

## 2. Deep Linking Integration

Deep links are processed via the custom `useDeepLinking` hook (`lib/hooks/configurators/use_deep_linking.dart`) using `app_links`.

```mermaid
sequenceDiagram
    autonumber
    participant App as Flutter App
    participant Hook as useDeepLinking Hook
    participant API as ApiService
    participant Auth as AuthService
    participant Router as GoRouter

    App->>Hook: Receive URI (arush://jahat/login?token=xyz)
    Hook->>Hook: Verify Scheme (arush) & Host (jahat)
    Hook->>API: verifyToken(tokenParam)
    API-->>Hook: Exchanged Auth Token
    Hook->>Auth: storeToken(exchangedToken)
    Hook->>Router: Redirect to /dashboard
```

### Native Android Manifest Configuration (`AndroidManifest.xml`)

```xml
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="arush" android:host="jahat" android:pathPrefix="/" />
</intent-filter>
```

---

## 3. Standard UI Page Layout Templates

`jahat` enforces a consistent UI hierarchy using wrapper components to minimize boilerplate across screens.

### A. General Screen Template (`lib/widgets/template.dart`)
Includes header navigation, custom app bar, bottom navigation bar (Curved Navigation Bar), scroll behavior, and safe area wrapping.

### B. Chat Screen Template (`lib/widgets/chat_template.dart`)
Tailored for conversational UI (e.g., AI agent screen), managing message lists, auto-scroll, text/voice input fields, and loading states.

### C. Surface Card Container (`lib/widgets/surface_card.dart`)
Standard card widget for rendering rounded panels, shadows, and content blocks consistently across dark and light themes.

---

## 4. Theme Management

Theme configurations are localized in `lib/config/theme.dart` and exposed through `themeProvider` (`lib/provider/theme_provider.dart`).

- Supports **Light Theme** and **Dark Theme**.
- Persian typography (RTL) defaults to `IRANSans` / `IRANYekan` font families.
- Automatically adjusts colors, surface cards, inputs, and navigation bars according to `ThemeMode`.
