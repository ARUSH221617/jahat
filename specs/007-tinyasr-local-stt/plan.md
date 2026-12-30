# Implementation Plan: On-Device TinyASR Local STT & AI Customization

**Feature Branch**: `007-tinyasr-local-stt`  
**Spec**: [`spec.md`](./spec.md)  
**Created**: 2026-12-30

---

## 1. Architecture Overview

```mermaid
flowchart TD
    subgraph Client ["apps/jahat_app (Flutter)"]
        Pet["Pet Agent\npet_agent_provider.dart"]
        VC["Voice Chat\nvoice_chat.dart"]
        Chat["Chat Room\nchat_room_page.dart"]
        UI["AI Customization\n/settings/ai"]
        Stt["SttService\nai_speech_service.dart"]
        Mgr["TinyAsrModelManager\n(Cache dir + SHA-256 + Prefs)"]
        Prompt["Download Prompt Sheet"]
        FFI["packages/tinyasr_flutter\n(dart:ffi + Isolate)"]
        API["API STT Fallback\n(local errors only)"]
    end

    subgraph Backend ["server/core-api & Infra"]
        ManifestEP["GET /api/v1/ai/stt/models"]
        S3["Jahat S3 / CDN"]
        Sync["scripts/sync-tinyasr-models.*"]
    end

    Pet --> Stt
    VC --> Stt
    Chat --> Stt
    UI --> Mgr
    UI --> ManifestEP
    Mgr --> S3
    Stt -->|no model| Prompt
    Prompt --> Mgr
    Stt -->|model ready| FFI
    Stt -.->|local failure only| API
    Sync --> S3
    ManifestEP -.-> S3
```

---

## 2. Manifest API Contract (`GET /api/v1/ai/stt/models`)

```json
{
  "manifestVersion": "2026.12.1",
  "engineVersion": "<pinned-commit-or-tag>",
  "updatedAt": "2026-12-30T08:00:00Z",
  "lidModel": {
    "id": "tinylid",
    "version": "1",
    "sizeBytes": 4194304,
    "sha256": "<hex>",
    "url": "https://<cdn>/tinyasr/v1/tinylid.bin.gz",
    "compression": "gzip"
  },
  "models": [
    {
      "code": "fa",
      "packId": "fa",
      "nameEn": "Persian",
      "nameNative": "فارسی",
      "script": "Arabic",
      "isRtl": true,
      "version": "1",
      "sizeBytes": 35861299,
      "sha256": "<hex>",
      "url": "https://<cdn>/tinyasr/v1/models/fa.bin.gz",
      "compression": "gzip",
      "werFleurs": 5.5,
      "cerFleurs": 1.9
    }
  ]
}
```

---

## 3. Package Layout: `packages/tinyasr_flutter`

```text
packages/tinyasr_flutter/
├── pubspec.yaml
├── UPSTREAM_VERSION
├── lib/
│   ├── tinyasr_flutter.dart
│   └── src/
│       ├── bindings.dart             # dart:ffi bindings for tinyasr.h & tinylid.h
│       ├── tinyasr_engine.dart       # Isolate-backed streaming + beam=4 second-pass
│       └── tinylid_detector.dart     # 4 MiB spoken-language ID wrapper
├── android/jniLibs/{arm64-v8a,armeabi-v7a,x86_64}/libtinyasr.so
├── ios/Frameworks/TinyASR.xcframework
└── windows/tinyasr.dll
```

---

## 4. Storage Layout (Cache Directory)

```text
<cacheDir>/tinyasr/
├── manifest.json             # Last fetched catalog for offline display
├── models/<packId>.bin       # Decompressed verified language packs
├── tinylid.bin               # Optional ~4 MiB language-ID model
└── downloads/<packId>.part   # Temp file removed on cancel/error
```

Persisted metadata (`SharedPreferences`):
- `tinyasr_active_lang`: active language pack code (e.g., `fa`).
- `tinyasr_auto_detect_enabled`: boolean flag for TinyLID.
- `tinyasr_downloaded_packs`: JSON map of installed pack metadata (`version`, `sizeBytes`, `sha256`, `path`, `downloadedAt`).

---

## 5. Impacted Files

| Layer | Path | Responsibility |
| :--- | :--- | :--- |
| Script | `scripts/sync-tinyasr-models.*` | Mirror upstream TinyASR + `tinylid` to S3, compute SHA-256, publish manifest JSON |
| Backend | `server/core-api/src/modules/...` | Serve `GET /api/v1/ai/stt/models` with `ETag` & `Cache-Control` |
| Contracts | `docs/openapi.json`, `packages/api-contracts` | OpenAPI schema + typed client |
| Native FFI | `packages/tinyasr_flutter/` | Rust/C prebuilt binaries + Dart FFI + background Isolate |
| Service | `apps/jahat_app/lib/services/ai/tinyasr_model_manager.dart` | Manifest fetch/cache, download w/ progress/cancel, SHA-256, delete |
| Service | `apps/jahat_app/lib/services/ai/ai_speech_service.dart` | Streaming PCM16k + second-pass decode + TinyLID + `TinyAsrModelRequiredException` + error-only API fallback |
| UI | `apps/jahat_app/lib/pages/student/settings.dart` | Add "شخصی‌سازی هوش مصنوعی" section linking to `/settings/ai` |
| UI | `apps/jahat_app/lib/pages/settings/ai_customization_page.dart` | Searchable dynamic language list, confirmation dialog, TinyLID toggle, 4-state UI |
| UI | `apps/jahat_app/lib/widgets/ai/tinyasr_download_sheet.dart` | Compact bottom sheet when mic is triggered with zero downloaded models |
| Routes | `apps/jahat_app/lib/config/routes/app_routes.dart` | Register `/settings/ai` (`name: 'settings-ai'`) |
| Call Sites | `voice_chat.dart`, `pet_agent_provider.dart`, `chat_room_page.dart` | Handle `TinyAsrModelRequiredException` + live partials in Voice Chat |
