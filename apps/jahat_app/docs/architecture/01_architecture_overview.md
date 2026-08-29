# 01. Architecture Overview & Startup Lifecycle

This document describes the high-level architecture, technology stack, directory layout, and startup lifecycle of the `jahat` application framework. Use this document as the foundation when replicating or extending the base application.

---

## 1. High-Level Architecture Diagram

```mermaid
graph TD
    UI[Flutter UI Layer<br/>HookConsumerWidget / Material.router] --> State[State Management Layer<br/>Riverpod StateNotifiers / AuthStateProvider]
    State --> API[Network API Layer<br/>Dio Interceptors / ApiService]
    State --> DB[Local Persistence Layer<br/>Sqflite DAOs / CacheDao]
    API --> Sync[Offline Sync & Conflict Resolution<br/>UserSyncService]
    DB --> Sync
```

---

## 2. Core Technology Stack

- **UI Framework:** Flutter (SDK `>=3.19.6 <4.0.0`)
- **State Management:** Riverpod (`hooks_riverpod: ^2.6.1`) + Flutter Hooks (`flutter_hooks: ^0.20.5`)
- **Navigation & Routing:** GoRouter (`go_router: ^14.6.2`)
- **HTTP Client:** Dio (`dio: ^5.2.0`) with custom logging & authentication interceptors
- **Local Database:** Sqflite (`sqflite: ^2.3.0`) using DAO (Data Access Object) pattern
- **Push Notifications & Deep Linking:** Firebase Messaging (`firebase_messaging: 16.1.1`), `flutter_local_notifications`, `app_links: ^3.0.0`
- **Environment & Config:** `flutter_dotenv` (`.env`)

---

## 3. Directory Layout Standard

```
lib/
├── config/                  # App-wide routing, theme, and global providers
│   ├── providers/           # Core providers (e.g. auth_state_provider.dart)
│   ├── routes/              # AppRoutes and GoRouter definitions
│   └── theme.dart           # Light/dark ThemeData definitions
├── hooks/                   # Custom Flutter hooks (e.g. use_deep_linking.dart)
├── models/                  # Pure Dart data models with JSON serialization
├── pages/                   # Feature screens grouped by module (agent, student, learn, exam)
├── provider/                # Feature-specific Riverpod Notifiers (dashboard, user, learn, etc.)
├── services/                # Business services, network API, DB, logger, notifications
│   ├── database/            # Sqflite DAOs (user_dao, cache_dao, exam_dao, document_dao)
│   ├── dio/                 # Dio interceptors and client setup
│   ├── logger/              # AppLogger, StartupAuditService
│   ├── sync/                # Data synchronization services (user_sync_service.dart)
│   └── api.dart             # Central API service interface and Dio mapping
├── utils/                   # Shared helpers (toast, duration, date formatters, encryption)
└── main.dart                # Entry point, startup gate, and initialization sequence
```

---

## 4. Startup Lifecycle (`StartupGate`)

App initialization is guarded by `StartupGate` in `lib/main.dart` to guarantee that core subsystems complete before rendering the main application UI.

```mermaid
flowchart TD
    Start([main rawArgs]) --> LoggerInit[Initialize AppLogger]
    LoggerInit --> Gate[StartupGate]
    Gate --> FB[1. Firebase.initializeApp]
    Gate --> Env[2. dotenv.load]
    Gate --> Cipher[3. XorCipher init]
    Gate --> Notif[4. NotificationService.initialize]
    Gate --> DB[5. DatabaseService.database]
    Gate --> Health[6. ApiService.checkHealth]
    
    FB --> Assessment{All Phase Checks Pass?}
    Env --> Assessment
    Cipher --> Assessment
    Notif --> Assessment
    DB --> Assessment
    Health --> Assessment
    
    Assessment -- Yes --> RenderApp[Render Application ALC]
    Assessment -- No --> StartupScreen[Show Startup Error Screen]
    StartupScreen --> Retry[Retry / Continue with Limits]
```

### Key Initialization Phases

1. **`Firebase.initializeApp`**: Connects native Firebase messaging / analytics services.
2. **`dotenv.load`**: Loads `.env` configuration file containing API base URL and secrets.
3. **`XorCipher`**: Initializes key-based payload decryption for local file/asset caching.
4. **`NotificationService().initialize()`**: Registers push notification channels and handlers.
5. **`DatabaseService().database`**: Executes Sqflite schema migrations and verifies DB ready state.
6. **`checkServerHealth()`**: Sends a lightweight health request to the backend server.
