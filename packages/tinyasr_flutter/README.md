# tinyasr_flutter

Dart FFI wrapper for Telegram's on-device [TinyASR](https://github.com/dkaraush/tinyasr) (C API ABI v10) and TinyLID spoken language identification.

Pinned upstream metadata lives in [`UPSTREAM_VERSION`](./UPSTREAM_VERSION):
- Commit SHA: `c2e03f26442ab2e4b9e14c3919a85eede2f86d84`
- C API ABI version: `10`
- Crate version: `0.1.0` (Rust edition `2024`)
- License: `Apache-2.0`

## Prebuilt Native Binary Layout

Place CI-built binaries in the following directories when bundling with the Flutter app:

```text
packages/tinyasr_flutter/
├── android/
│   └── jniLibs/
│       ├── arm64-v8a/libtinyasr.so
│       ├── armeabi-v7a/libtinyasr.so
│       └── x86_64/libtinyasr.so
├── ios/
│   └── Frameworks/
│       └── TinyASR.xcframework
└── windows/
    └── tinyasr.dll
```

> **Note**: Prebuilt binaries are **not** checked into this repository and were not compiled in the Linux sandbox because Android NDK, macOS/Xcode, and Windows MSVC toolchains are unavailable here. Trigger `.github/workflows/build-tinyasr-native.yml` in GitHub Actions to build all three targets from the pinned commit.

## Key Upstream ABI v10 Constraints

1. **One language per session/file**: `tinyasr_session_new` and `tinyasr_file_new` accept a single language code (no comma-separated lists, no `NULL`, no `start_lang`). Use `TinyLidDetector` (`tinylid_detect`) first when auto-detect is enabled.
2. **Required `silero_vad.onnx` and uncompressed `.tzf`**: All upstream model files are distributed gzipped (`.gz`). Callers must gunzip both `silero_vad.onnx` and the chosen language pack (e.g. `fa.tzf` for Persian v2) before calling `loadModel`.
3. **Library-owned return strings**: `tinyasr_lang`, `tinyasr_session_lang`, `tinyasr_file_lang`, `tinyasr_session_push`, `tinyasr_session_finish`, `tinyasr_file_next`, and `tinylid_language` return `const char*` owned by the native library. There is no string-free function; this package copies them to Dart `String` immediately and never calls `free` on them.
4. **Thin `cdylib` wrapper for Android/Windows**: Upstream `Cargo.toml` only emits `["rlib", "staticlib"]`. iOS links `libtinyasr.a` statically (`DynamicLibrary.process()`), while Android `.so` and Windows `.dll` are built via a thin `cdylib` wrapper crate with `features = ["c-api"]`.
5. **Single-session memory cap**: `TinyAsrEngine` runs inference in a background Dart `Isolate` and closes any previous session/model before loading or starting a new one.

## Verification

```bash
cd packages/tinyasr_flutter
dart pub get
dart analyze
dart test
```
