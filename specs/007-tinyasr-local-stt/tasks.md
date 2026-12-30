# Tasks: On-Device TinyASR Local STT & AI Customization

**Feature Branch**: `007-tinyasr-local-stt`  
**Spec**: [`spec.md`](./spec.md) | **Plan**: [`plan.md`](./plan.md)

---

## Phase 1 — Backend, Manifest & S3 Tooling
- [ ] Pin upstream `dkaraush/tinyasr` commit SHA / release tag and confirm `TINYASR_CDN_BASE_URL` env var
- [ ] Add `scripts/sync-tinyasr-models.*` to download/mirror INT4 packs + `tinylid`, compute SHA-256, upload to Jahat S3, and generate manifest JSON
- [ ] Implement `GET /api/v1/ai/stt/models` in `server/core-api` with `ETag` and `Cache-Control` headers
- [ ] Update `docs/openapi.json` and regenerate/update `packages/api-contracts`

## Phase 2 — Native FFI Package (`packages/tinyasr_flutter`)
- [ ] Add CI workflow / build script to produce prebuilt `libtinyasr` binaries for Android (`arm64-v8a`, `armeabi-v7a`, `x86_64`), iOS (`arm64` XCFramework), and Windows (`x64` DLL)
- [ ] Implement `dart:ffi` bindings for `include/tinyasr.h` and `include/tinylid.h`
- [ ] Wrap streaming + second-pass (`beam=4`) inference and `TinyLidDetector` in a background Dart `Isolate`

## Phase 3 — Model Manager & `SttService` Integration
- [ ] Implement `TinyAsrModelManager` (manifest fetch + offline cache, download with progress/cancel, gzip decompress, SHA-256 verify, atomic rename, delete, cache-dir storage, prefs)
- [ ] Update `SttService` in `apps/jahat_app/lib/services/ai/ai_speech_service.dart` to:
  - Record/stream 16 kHz mono PCM16
  - Emit live partial transcripts and run second-pass `beam=4` on stop
  - Integrate optional TinyLID auto-switching among downloaded packs
  - Throw `TinyAsrModelRequiredException` when zero models are downloaded (no silent API call)
  - Fall back to cloud API STT strictly on local decoding/runtime failures
- [ ] Verify `CacheService` / "Clear Cache" button cleanly deletes `<cacheDir>/tinyasr/` and model manager recovers state

## Phase 4 — Flutter UI & Call Sites
- [ ] Register `/settings/ai` (`name: 'settings-ai'`) in `apps/jahat_app/lib/config/routes/app_routes.dart`
- [ ] Add **«شخصی‌سازی هوش مصنوعی»** section/row in `apps/jahat_app/lib/pages/student/settings.dart`
- [ ] Build `AiCustomizationPage` (`/settings/ai`) with:
  - Summary card (storage used + active language badge)
  - TinyLID toggle + `~4 MiB` download confirmation
  - Searchable dynamic language list (download confirmation w/ size & mobile-data warning, progress + cancel, active badge, delete)
  - Full 4-state policy (`LoadingState.list()`/`JahatSkeleton`, Empty, Error w/ Retry, Offline w/ downloaded packs)
  - Strict LTR wrapping for codes, sizes, and hashes
- [ ] Build compact `TinyAsrDownloadSheet` triggered on `TinyAsrModelRequiredException`
- [ ] Wire `TinyAsrDownloadSheet` into `voice_chat.dart` (plus live partial text), `pet_agent_provider.dart`, and `chat_room_page.dart`

## Phase 5 — Testing & Verification
- [ ] Unit tests for `TinyAsrModelManager` (SHA-256 pass/fail, cancel cleanup, Clear Cache recovery, offline manifest fallback)
- [ ] Unit tests for `SttService` (model-missing exception, error-only API fallback)
- [ ] Widget tests for `AiCustomizationPage` (4 states, search filter, download confirmation dialog, offline banner)
- [ ] End-to-end manual verification on Android, iOS, and Windows x64 (Persian & English speech)
