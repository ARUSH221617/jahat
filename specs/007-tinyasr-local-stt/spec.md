# Feature Specification: On-Device TinyASR Local STT & AI Customization

**Feature Branch**: `007-tinyasr-local-stt`  
**Created**: 2026-12-30  
**Status**: Draft  
**Scope**: `packages/tinyasr_flutter`, `apps/jahat_app` (AI Customization UI, `SttService`, Pet Agent, Voice Chat, Chat Room), `server/core-api` (TinyASR Manifest API), `packages/api-contracts`, `docs/openapi.json`  
**Engine**: [Telegram TinyASR](https://github.com/dkaraush/tinyasr) (Apache-2.0, Rust library with C API, INT4 Zipformer/Zapformer models ~30–38 MiB/pack, ~120 MiB RAM loaded) + `tinylid` (~4 MiB, 78 languages)

---

## 1. Context & Problem Statement

In Jahat's Flutter client (`apps/jahat_app`), voice-to-text (STT) is currently performed via remote HTTP API calls inside [`SttService`](../../apps/jahat_app/lib/services/ai/ai_speech_service.dart):
- **Pet Agent** ([`pet_agent_provider.dart`](../../apps/jahat_app/lib/provider/pet_agent_provider.dart)) calls `sttServiceProvider.transcribeFile(...)`.
- **Voice Chat** ([`voice_chat.dart`](../../apps/jahat_app/lib/pages/agent/voice_chat.dart)) calls `sttServiceProvider.startListening()` / `stopListening()`.
- **Chat Room** ([`chat_room_page.dart`](../../apps/jahat_app/lib/pages/chat/chat_room_page.dart)) calls `sttServiceProvider.transcribeFile(...)`.

Remote STT introduces latency, recurring API cost, privacy concerns, and requires continuous internet connectivity. Replacing default client STT with **Telegram's TinyASR** enables fast, private, offline speech recognition directly on Android, iOS, and Windows desktop devices.

### Out of Scope / Non-Goals
- Replacing or modifying [`WakeWordService`](../../apps/jahat_app/lib/services/voice/wake_word_service.dart) (remains on OS `speech_to_text`).
- Changing Text-to-Speech ([`TtsService`](../../apps/jahat_app/lib/services/ai/ai_speech_service.dart)).
- Mixed-language code-switching inside a single recognition session (TinyASR accepts one language per session).
- Web/WASM client integration in this phase (Android, iOS, Windows x64 only).
- Removing the existing API STT code path entirely (retained strictly as a fallback for failed local jobs and unrelated services).

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 — AI Customization Settings & Dynamic Language Downloads (Priority: P1) 🎯 MVP

A user opens **Settings** (`apps/jahat_app/lib/pages/student/settings.dart`), taps the new **«شخصی‌سازی هوش مصنوعی» (AI Customization)** entry, and navigates to `/settings/ai`. The page dynamically lists all TinyASR-supported languages fetched from `GET /api/v1/ai/stt/models` (hosted via Jahat S3/CDN). The user can search languages, confirm a download (seeing exact size + mobile-data warning), monitor progress, cancel, delete downloaded packs, and choose the active STT language.

**Acceptance Scenarios**:
1. **Given** the user opens `/settings/ai` with internet, **Then** the page renders shimmer skeletons (`LoadingState.list()` / `JahatSkeleton`) until the manifest loads, then displays all TinyASR languages dynamically with search filtering.
2. **Given** the user taps a non-downloaded language, **Then** a confirmation dialog shows the language name, exact size (e.g., `34.2 MiB`), mobile-data warning if on cellular, and privacy note before downloading.
3. **Given** a download is in progress, **Then** a determinate progress bar and Cancel button are shown; canceling removes the `.part` file cleanly.
4. **Given** a download completes, **Then** SHA-256 integrity is verified before moving the file into place; mismatches delete the file and show a localized error with Retry.
5. **Given** the user is offline, **Then** `/settings/ai` shows an offline banner while still displaying and allowing selection/deletion of already-downloaded models using the cached manifest.
6. **Given** the user taps "پاک کردن حافظه پنهان" (Clear Cache) in Settings, **Then** downloaded TinyASR models in the cache directory are also deleted, and `TinyAsrModelManager` resets cleanly on next check.

---

### User Story 2 — On-Device Streaming + Second-Pass Transcription (Priority: P1) 🎯 MVP

When at least one TinyASR model is downloaded, Pet Agent, Voice Chat, and Chat Room voice transcription run locally via TinyASR using 16 kHz PCM audio, streaming live partial text while speaking and running a full-context second pass (`beam=4`) on stop.

**Acceptance Scenarios**:
1. **Given** a user has downloaded Persian (`fa`) and taps the mic in Voice Chat, **Then** live partial transcripts appear as they speak, and stopping triggers second-pass refinement (`beam=4`) with punctuation.
2. **Given** a user triggers voice transcription in Pet Agent or Chat Room with a model installed, **Then** `SttService.transcribeFile()` runs locally via TinyASR without calling the remote API.
3. **Given** local TinyASR throws a runtime/decode error (e.g., unsupported container/codec), **Then** `SttService` falls back to the existing cloud API STT and logs a warning.

---

### User Story 3 — Download Prompt When No Model Is Installed (Priority: P1)

When a user triggers voice input anywhere in the app with **no** TinyASR model downloaded, the app **does not** silently call the cloud API. Instead, it presents a compact bottom sheet offering to download the suggested language (e.g., Persian / active locale) immediately or open `/settings/ai` to browse all languages.

**Acceptance Scenarios**:
1. **Given** zero TinyASR packs exist on disk, **When** the user starts voice chat or transcribes a voice message, **Then** `SttService` raises `TinyAsrModelRequiredException` without hitting the cloud API.
2. **Given** the download prompt sheet opens, **Then** the user can tap to download the suggested language inline (with size/progress) or jump to `/settings/ai`.

---

### User Story 4 — Optional TinyLID Auto Language Detection (Priority: P2)

In `/settings/ai`, users can enable **TinyLID** (~4 MiB) auto-detection so that when multiple language packs are downloaded, spoken speech automatically switches to the matching downloaded model for that session.

**Acceptance Scenarios**:
1. **Given** the user toggles TinyLID on without `tinylid.bin` downloaded, **Then** a confirmation dialog prompts to download `~4 MiB` from Jahat S3/CDN with progress and SHA-256 verification.
2. **Given** TinyLID is enabled and multiple models are downloaded, **When** the user speaks a language that matches a downloaded pack, **Then** the engine restarts the session using that pack.
3. **Given** the detected language is not downloaded, **Then** the engine continues using the user's primary active language.

---

## 3. Functional & Non-Functional Requirements

### Functional Requirements
- **FR-001**: Dedicated Dart FFI package `packages/tinyasr_flutter` wrapping `include/tinyasr.h` and `include/tinylid.h` using prebuilt native libraries for Android (`arm64-v8a`, `armeabi-v7a`, `x86_64`), iOS (`arm64` XCFramework), and Windows (`x64` DLL).
- **FR-002**: Background Dart `Isolate` runs all FFI inference so the UI thread is never blocked.
- **FR-003**: At most **one** TinyASR recognizer session (~120 MiB RAM) is loaded at a time; switching languages disposes the previous session first.
- **FR-004**: `GET /api/v1/ai/stt/models` in `server/core-api` serves a versioned JSON manifest with `ETag` / `Cache-Control` headers referencing self-hosted S3/CDN URLs and SHA-256 checksums for all supported TinyASR language packs and `tinylid`.
- **FR-005**: OpenAPI 3.0 contract in `docs/openapi.json` and `packages/api-contracts` is updated with the manifest endpoint schema.
- **FR-006**: Helper sync script mirrors pinned TinyASR language packs + `tinylid` to Jahat S3/CDN and generates/publishes the manifest JSON with SHA-256 hashes.
- **FR-007**: Models, `tinylid`, cached manifest, and `.part` downloads are stored inside the **cache directory** (`getTemporaryDirectory()` / `CacheService`-managed `<cacheDir>/tinyasr/`) so "Clear Cache" deletes them.
- **FR-008**: All UI states follow Jahat's **4-state policy**: Shimmer Loading (`LoadingState.list()` / `JahatSkeleton`), Empty, Error with Retry, and Offline mode showing cached/downloaded models.
- **FR-009**: Technical strings (language codes, SHA-256, byte sizes) are isolated with `Directionality(textDirection: TextDirection.ltr)`.
- **FR-010**: Existing cloud API STT is used **only** as fallback for failed local jobs or other backend services — never silently when no model is downloaded.

### Open Implementation Decisions
- Confirm exact **S3 bucket / CDN base URL** and env var name (e.g., `TINYASR_CDN_BASE_URL`).
- Confirm pinned **upstream `dkaraush/tinyasr` commit SHA / release tag** for reproducible CI binary builds and model checksums.
