# Implementation Plan: Roadmap Background Delivery (Core API + Flutter Runtime)

**Branch**: `005-roadmap-background-delivery` | **Date**: 2026-12-16 | **Spec**: [spec.md](file:///d:/arush/jahat/specs/005-roadmap-background-delivery/spec.md)

## Summary

Close the gap between the biome studio (commit `4d15be60`) and the learner:
1. **Core API** validates/normalizes `canvasConfig.background` on save (`tintOpacity <= 0.14`, safe URL schemes, field whitelist) and returns it unchanged on read. No Prisma migration — JSON column only.
2. **Flutter** renders resolved backgrounds: per-chapter override → default → bundled `Biome`; light/dark variant selection; raster first, SVG fallback (already-installed `flutter_svg`); tint clamp; sync moved out of `build`; active chapter derived from roadmap state.

---

## Technical Context

- **Core API**: `server/core-api` (Fastify 5, Prisma 6, `zod` 3 already a dependency). Entry point `saveCourseRoadmap` in `src/modules/roadmaps/roadmap_builder.service.ts`; tests via `tsx --test "test/modules/**/*.test.ts"`.
- **Flutter**: `apps/jahat_app` (Flutter 3.x, `flutter_svg` 2.3.0 already in `pubspec.yaml`, `flutter_cache_manager`). Files: `lib/models/roadmap/roadmap_model.dart`, `lib/pages/roadmap/roadmap_page.dart`, `lib/widgets/roadmap/world_map_painter.dart`, `lib/widgets/roadmap/world_map_canvas.dart`, `lib/services/world/terrain_cache.dart`.
- **Shared types**: `packages/shared-types/src/roadmap-geometry.ts` (`BiomeAssetVariant`, `ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity = 0.14`).

---

## Project Structure (Modified Files)

### 1. Core API (`server/core-api`)
- **NEW** `src/modules/roadmaps/roadmap_background.ts` — zod schema + `normalizeRoadmapCanvasConfig(value)`:
  - accepts `undefined`/`null` → `undefined`/`null`;
  - validates `background.default` and `background.chapters[chapterId]` via `BiomeAssetVariant` shape;
  - URL fields: only `http:`/`https:` or root-relative `/...`; reject `javascript:`, `data:`, empty;
  - clamps `tintOpacity` to `[0, 0.14]` (clamp, do not fail — matches Flutter `clamp`);
  - preserves unknown keys at `canvasConfig` and `background.chapters` level (passthrough for chapter keys);
  - invalid `tintOpacity > 0.14` → reject per spec US1.2: throw `RoadmapSaveValidationError`.
- **EDIT** `src/modules/roadmaps/roadmap_builder.service.ts` — call `normalizeRoadmapCanvasConfig(input.canvasConfig)` before `toNullableJson` on create and update.
- **NEW** `test/modules/roadmap_background.test.ts` — unit tests: round-trip default + chapters, tint rejection, bad URL rejection, partial `canvasConfig` update does not wipe `background` (fake tx), existing roadmaps without `background` unaffected.

### 2. Flutter App (`apps/jahat_app`)
- **EDIT** `lib/models/roadmap/roadmap_model.dart`:
  - `BiomeBackgroundVariant.resolveUrl({required bool isDark, bool allowSvg = false})` — raster first, SVG fallback (matches `resolveUrl` existing + add `resolveSvgUrl`).
  - `RoadmapBackgroundConfig.resolveForChapter(String? chapterId)` — unchanged contract; ensure fallback default when chapterId null.
- **EDIT** `lib/services/world/terrain_cache.dart`:
  - `loadSvgUrl(String url)` using `DefaultCacheManager` + `flutter_svg` (`vg.loadPicture(SvgBytesLoader(bytes), null)`) → `picture.toImage(1659, 948)` → LRU `_put(_urlKey(url), image)`; graceful `null` on failure.
  - keep `maxBiomes = 3`.
- **EDIT** `lib/pages/roadmap/roadmap_page.dart`:
  - remove `_scheduleCustomBackgroundSync` call from `_buildWorldMapScroll`; invoke from provider listener / `didChangeDependencies` / chapter selection instead;
  - resolve active chapter id: `_selectedChapterId ?? chapterIdOf(activeNode)` before resolving variant;
  - add `_requestedCustomSvgUrl` / `_activeCustomSvgUrl` + SVG fallback when raster URL missing, using `TerrainCache.loadSvgUrl`;
  - cancel-stale guard via request token; no bare spinner; fallback to bundled biome.
- **EDIT** `lib/widgets/roadmap/world_map_painter.dart` / `world_map_canvas.dart` — no structural change required if SVG is rasterized to `ui.Image` before passing as `customTerrainImage`. Keep `0.14` clamp and `JahatMood.arena` skip.
- **NEW** `test/roadmap_background_resolution_test.dart` — Dart unit tests: resolve order, dark/light URL selection, SVG fallback, tint clamp, JSON round-trip.

---

## Phased Rollout

1. **Phase 1 — Core API validation**: `roadmap_background.ts`, wire into `saveCourseRoadmap`, unit tests.
2. **Phase 2 — Flutter model & cache**: `resolveSvgUrl`, `TerrainCache.loadSvgUrl`.
3. **Phase 3 — Flutter page wiring**: remove build-side-effect sync, active chapter derivation, SVG fallback, request cancellation.
4. **Phase 4 — Verification**: `pnpm --filter @jahat/core-api test`, `flutter test test/roadmap_background_resolution_test.dart`, `flutter analyze`.

---

## Risks / Trade-offs

- Clamping vs rejecting tintOpacity: spec accepts rejection (`400 INVALID_ROADMAP_PAYLOAD`) at API and clamp at Flutter. Chosen: reject at API save, clamp at render.
- SVG rasterization to `ui.Image` reuses existing painter path; no custom `RenderBox`. Ceiling: 1659×948 fixed raster; revisit if vector crispness needed at zoom > 1.5.
- `flutter_svg` decode runs in isolate via `compute` internally — acceptable.
