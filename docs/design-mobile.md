# Mobile Design Architecture (`design-mobile.md`)

This document specifies the technical design, system architecture, visual design language, UX patterns, and data flow for the Jahat mobile application ([apps/jahat_app/](../apps/jahat_app/)).

---

## 1. System Architecture & Core Stack

The mobile application is built with **Flutter** (Dart 3.x) targeting Android, iOS, and desktop platforms with a clean, reactive, offline-first architecture.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   Presentation Layer (Flutter Widgets)                 │
│   Roadmap Canvas │ Interactive Player │ Boss Battle │ Telegram Chat    │
│   Remedial Heatmap │ Pet Sanctuary │ Gamification Header               │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Riverpod State Management Layer                      │
│   RoadmapNotifier │ ChatNotifier │ RemedialNotifier │ PetNotifier      │
│   ExamNotifier │ VideoPlayerNotifier │ SyncNotifier                    │
└─────────────────┬───────────────────────────────────┬──────────────────┘
                  │                                   │
                  ▼                                   ▼
┌──────────────────────────────────┐ ┌───────────────────────────────────┐
│     Persistence & Cache (SQLite) │ │     Network Layer (Dio)           │
│   DatabaseService │ CacheService │ │   CoreApiClient │ ApiService      │
│   DAOs: Roadmap, Chat, Exam,     │ │   Endpoints: /api/v1 & /ai/v1     │
│         Gamification, Remedial   │ │   Interceptors & Token Auth       │
└──────────────────────────────────┘ └───────────────────────────────────┘
```

### 1.1 Technology Stack
* **Framework**: Flutter 3.x / Dart 3.x
* **State Management**: [hooks_riverpod](https://pub.dev/packages/hooks_riverpod) + [flutter_hooks](https://pub.dev/packages/flutter_hooks)
* **Routing & Deep Linking**: [go_router](https://pub.dev/packages/go_router) with declarative route guards and `arush://` scheme
* **Networking**: [dio](https://pub.dev/packages/dio) with custom interceptors for authentication, error handling, and URL normalization
* **Local Persistence**: [sqflite_common_ffi](https://pub.dev/packages/sqflite_common_ffi) / SQLite with schema migrations and DAO pattern
* **Design & Styling**: Custom design tokens matching Web OKLCH design system; Material 3 with Persian RTL directionality
* **Media & Audio**: Video player, audio waveform visualizer, image/file picker with S3 presigned upload

### 1.2 Application Lifecycle & Startup Gate
The entry point in [main.dart](../apps/jahat_app/lib/main.dart) implements a staged startup sequence managed by `StartupGate` and `StartupAuditService`:

1. **Logger Initialization**: [AppLogger](../apps/jahat_app/lib/services/logger/logger.dart) configures structured logging inside `runZonedGuarded`.
2. **Startup Dependencies**:
   - Environment variables loaded via `.env` with fallback defaults ([env.dart](../apps/jahat_app/lib/utils/env.dart)).
   - XOR Cipher key initialization for sensitive in-memory assets ([xor_cipher.dart](../apps/jahat_app/lib/utils/xor_cipher.dart)).
   - Notification service initialization ([notification_service.dart](../apps/jahat_app/lib/services/notification_service.dart)).
   - Database factory configuration for multi-platform SQLite initialization ([database_service.dart](../apps/jahat_app/lib/services/database_service.dart)).
   - Backend health probe to verify API gateway connectivity.
3. **Route Guard & Navigation**:
   - `routerProvider` watches `authStateProvider` ([auth_state_provider.dart](../apps/jahat_app/lib/config/providers/auth_state_provider.dart)).
   - Unauthenticated sessions route to `/login` or `/`.
   - Authenticated sessions route to `/dashboard`.
   - Push notifications and deep links are resolved via [push_notification_router.dart](../apps/jahat_app/lib/services/push_notification_router.dart).

---

## 2. Visual Design System & Theming

The mobile design system mirrors the web platform's OKLCH color space, adapted into sRGB tokens defined in [app_colors.dart](../apps/jahat_app/lib/config/theme/app_colors.dart) and [theme.dart](../apps/jahat_app/lib/config/theme.dart).

### 2.1 Color Tokens

| Web Token | Light Value | Dark Value | Dart Identifier | UI Role |
| :--- | :--- | :--- | :--- | :--- |
| `--background` | `#F8FDFE` | `#01070B` | `JahatColors.background` | Main scaffold surface (editorial paper canvas / deep night ocean) |
| `--foreground` | `#02141B` | `#F5F9FB` | `JahatColors.foreground` | High-contrast text & icons |
| `--card` | `#FFFFFF` | `#101D22` | `JahatColors.card` | Elevated card surfaces, bottom sheets, dialogs |
| `--card-foreground` | `#02141B` | `#F5F9FB` | `JahatColors.cardForeground` | Typography placed over card surfaces |
| `--primary` | `#2D38C8` | `#4B64D9` | `JahatColors.primary` | Brand primary color; CTA buttons, active nodes, focus rings |
| `--primary-foreground`| `#F8FDFE` | `#01070B` | `JahatColors.primaryForeground` | Text/icons inside primary buttons |
| `--secondary` | `#FFFFFF` | `#FFFFFF` | `JahatColors.secondary` | Secondary badges and helper pills |
| `--secondary-foreground`| `#02141B` | `#01070B` | `JahatColors.secondaryForeground` | Text inside secondary pills |
| `--muted` | `#E8F4F9` | `#071318` | `JahatColors.muted` | Subtle surface tints, progress tracks, disabled backgrounds |
| `--muted-foreground` | `#516770` | `#839298` | `JahatColors.mutedForeground` | Secondary captions, subtitle labels, inactive icons |
| `--accent` | `#FFCB00` | `#FFD95A` | `JahatColors.accent` | Jahat Gold; XP points, streak flame, star ratings |
| `--destructive` | `#C53637` | `#A12F2F` | `JahatColors.destructive` | Dangerous actions, exam timer warnings, boss damage |
| `--border` | `#D7E4E9` | `#101D22` | `JahatColors.border` | Hairline separators and card outlines |

### 2.2 Typography & RTL Rules
* **Locale**: Persian (`fa_IR`) primary, English (`en_US`) secondary.
* **Directionality**: Global RTL (`TextDirection.rtl`) across all screens.
* **Font Families**:
  - `IRANSans`: Primary font for body copy, buttons, quiz options, chat messages, and form fields.
  - `IRANYekan`: Display font for headings, XP counters, streak badges, report cards, and leaderboard scores.
  - `Monospace`: System monospace for math formulas, timecodes (`04:12`), and transaction tracking codes.
* **Scale Hierarchy**:
  - Display: 28px–32px, Bold (IRANYekan)
  - Heading Large: 22px–24px, Bold (IRANYekan)
  - Heading Medium: 18px–20px, Semi-Bold (IRANYekan)
  - Body Large: 16px, Regular/Medium (IRANSans)
  - Body Medium: 14px, Regular (IRANSans)
  - Caption: 11px–12px, Regular (IRANSans)

### 2.3 Radii & Elevation Hierarchy
Geometry scale defined in [app_dimensions.dart](../apps/jahat_app/lib/config/theme/app_dimensions.dart):
* `radiusSm` (6px): Filter chips, video timestamp badges, micro tags.
* `radiusMd` (8px): Form input fields, standard action buttons, chat bubbles.
* `radiusLg` (10px): Default containers, modal dialogs.
* `radiusXl` (14px): Course cards, diagnostic report cards, bottom sheet sheets.
* `radiusPill` (999px): Gamification badges, XP counters, avatar frames.
* **Shadow Strategy**: Multi-layer ambient drop shadows without harsh outlines.

---

## 3. Core Feature Modules & UX Architecture

### 3.1 Duolingo-Style Visual Roadmap
* **Canvas Component**: [roadmap_page.dart](../apps/jahat_app/lib/pages/roadmap/roadmap_page.dart) & [roadmap_path_painter.dart](../apps/jahat_app/lib/pages/roadmap/widgets/roadmap_path_painter.dart).
* **Path Rendering**: Computes cubic Bezier curves between sequentially ordered nodes on a 2D coordinate grid.
* **Node Types**:
  - `VIDEO_LESSON`: Video icon with circular progress ring.
  - `READING` / `LESSON`: Document icon for textual study.
  - `QUIZ` / `MINI_EXAM`: Lightning icon with star rewards (1 to 3 stars).
  - `BOSS_BATTLE`: Large pulsing node with crown/dragon glyph, neon glow shader.
  - `FINAL_EXAM`: Gold locked node completing a roadmap unit.
  - `CONSULTATION`: Teacher advisor icon.
* **Node States**: `LOCKED`, `AVAILABLE`, `IN_PROGRESS`, `COMPLETED`.
* **Companion Avatar**: Renders floating mascot speech bubble on the current target node ([roadmap_node_button.dart](../apps/jahat_app/lib/pages/roadmap/widgets/roadmap_node_button.dart)).
* **State Management**: [roadmap_provider.dart](../apps/jahat_app/lib/provider/roadmap_provider.dart) queries [RoadmapApi](../apps/jahat_app/lib/services/api/roadmap_api.dart) with local fallback via [RoadmapDao](../apps/jahat_app/lib/services/database/roadmap_dao.dart).

### 3.2 Interactive Video Player
* **Player Component**: [interactive_player_page.dart](../apps/jahat_app/lib/pages/player/interactive_player_page.dart).
* **Overlay Architecture**:
  - Video rendering viewport with Persian custom controls (speed selector, chapter skipper, fullscreen toggle).
  - Chapter timeline track with visual chapter break markers.
  - Timestamp-synchronized user comments stream ([timestamp_comment.dart](../apps/jahat_app/lib/models/video/timestamp_comment.dart)).
  - Mid-stream interactive quiz triggers ([in_video_quiz.dart](../apps/jahat_app/lib/models/video/in_video_quiz.dart)) that pause playback and require student response before progression.
* **State Management**: [interactive_video_provider.dart](../apps/jahat_app/lib/provider/interactive_video_provider.dart).

### 3.3 Exam Engine & Boss Battle Arena
* **Battle Arena Component**: [boss_battle_screen.dart](../apps/jahat_app/lib/pages/exam/boss_battle_screen.dart).
* **Turn-Based RPG Mechanics**:
  - `BossBattleState` model ([boss_battle_state.dart](../apps/jahat_app/lib/models/exam/boss_battle_state.dart)): Tracks player HP (100 max), player Shield (50 max), boss HP (100–300 max), turn index, combo multiplier, and status effects.
  - Correct question answer deals attack damage to boss and increases combo multiplier.
  - Incorrect answer triggers boss counter-attack, depleting player shield then HP, resetting combo.
  - Audio and haptic feedback on hit/miss events.
* **Paper-Based Descriptive Submissions**:
  - Image capture / camera picker for handwritten exam papers.
  - Direct upload via S3 presigned URL ([media_api.dart](../apps/jahat_app/lib/services/api/media_api.dart)).
  - Offline queue support for automatic retry upon reconnection.
* **Result Report**: [exam_result_report_page.dart](../apps/jahat_app/lib/pages/exam/exam_result_report_page.dart) displays breakdown of score, percentile, AI summary, and remedial triggers.

### 3.4 Telegram-Style Real-Time Chat
* **Components**: [chat_list_page.dart](../apps/jahat_app/lib/pages/chat/chat_list_page.dart), [chat_room_page.dart](../apps/jahat_app/lib/pages/chat/chat_room_page.dart), [telegram_waveform_widget.dart](../apps/jahat_app/lib/widgets/chat/telegram_waveform_widget.dart).
* **Multi-Channel Categorization**:
  - Tab filters: All, Courses, Support, Direct.
  - Unread badge counters per room and category.
* **Message Engine**:
  - Status indicators: Pending (`Clock`), Sent (`Single Check`), Delivered (`Double Check Grey`), Read (`Double Check Blue`).
  - Voice message player with animated audio amplitude waveform.
  - Media attachment handler (photos, documents) with upload progress indicators.
  - Reply-to preview banner and quoted message rendering.
* **Real-time Synchronization**:
  - [ChatRealtimeService](../apps/jahat_app/lib/services/chat_realtime_service.dart) provides SSE / WebSocket stream listening for incoming messages, typing events, and read receipts.
  - Offline SQLite persistence via [ChatDao](../apps/jahat_app/lib/services/database/chat_dao.dart).

### 3.5 AI Remedial Learning & Weakness Heatmap
* **Dashboard Component**: [remedial_dashboard_page.dart](../apps/jahat_app/lib/pages/ai/remedial_dashboard_page.dart).
* **Diagnostic Models**: [remedial_model.dart](../apps/jahat_app/lib/models/ai/remedial_model.dart).
  - `MasteryLevel`: `criticalWeakness`, `needsPractice`, `competent`, `mastered`.
  - `WeaknessHeatmapItem`: Visual matrix of error rates and mistake counts per subject and topic.
  - `RemedialAction`: Targeted interventions (micro-lessons, study schedules, practice quizzes).
* **Interactive Reassessment**:
  - Real-time quiz evaluation boosting mastery level and updating predicted exam score in memory and on the backend.
  - Offline completion persistence via [RemedialDao](../apps/jahat_app/lib/services/database/remedial_dao.dart).

### 3.6 Gamification Engine & Pet Sanctuary
* **Components**: [gamification_header.dart](../apps/jahat_app/lib/widgets/gamification/gamification_header.dart), [pet_sanctuary_page.dart](../apps/jahat_app/lib/pages/gamification/pet_sanctuary_page.dart), [skill_tree_page.dart](../apps/jahat_app/lib/pages/gamification/skill_tree_page.dart), [leaderboard_page.dart](../apps/jahat_app/lib/pages/gamification/leaderboard_page.dart).
* **Mechanics**:
  - XP points and dynamic level calculation (`level = sqrt(totalXp / 100) + 1`).
  - Daily streak tracking with flame multiplier.
  - Pet virtual companion: Happiness, Hunger, Energy, Mood, and Evolution stages.
  - Skill Tree: Visual branching node unlocks utilizing course gem currency.

---

## 4. Data Flow & Zero-Mock Architecture

All screens, state notifiers, and repository layers adhere to a strict **Zero-Mock Policy**:

```
[Remote Backend API] ◄──(Dio HTTP / SSE)──► [CoreApiClient]
                                                   │
                                                   ▼
                                         [Cache & Local SQLite]
                                                   │
                                                   ▼
                                         [Riverpod Notifiers]
                                                   │
                                                   ▼
                                         [Presentation Widgets]
                                     (Loading / Empty / Loaded / Error)
```

1. **Remote Fetch**: Providers request live data from [ApiService](../apps/jahat_app/lib/services/api.dart) endpoints.
2. **Local Cache First**: On launch or offline status, providers hydrate state from SQLite DAOs.
3. **Graceful Fallbacks**:
   - Empty data renders structured Persian empty-state illustrations with actionable buttons.
   - Network failure displays inline retry banners without synthesizing fake/mock fixtures.
   - Mutations write to local DAOs first with pending status, synced asynchronously via [OfflineSyncService](../apps/jahat_app/lib/services/sync/offline_sync_service.dart).

---

## 5. Security & Network Protocols

* **Token Management**: Bearer JWT stored in secure storage via [AuthService](../apps/jahat_app/lib/services/auth_service.dart), attached via Dio interceptors.
* **401 Handling**: Automatic token invalidation, local session wipe, and redirection to `/login`.
* **Path Normalization**: Base URL trimming to prevent redundant path nesting (`/api/v1/api/v1`).
* **Offline Encryption**: Sensitive student tokens and credentials protected with XOR cipher layer.
