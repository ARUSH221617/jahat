# Tasks: Roadmap Background Delivery (Core API + Flutter Runtime)

**Spec**: [spec.md](file:///d:/arush/jahat/specs/005-roadmap-background-delivery/spec.md) | **Plan**: [plan.md](file:///d:/arush/jahat/specs/005-roadmap-background-delivery/plan.md)

## Phase 1: Core API Validation
- [ ] **T001** Create `server/core-api/src/modules/roadmaps/roadmap_background.ts` with zod schema for `canvasConfig.background` (`default`, `chapters`), URL scheme check (`http`/`https`/root-relative only), `tintOpacity <= 0.14` reject, passthrough unknown keys; export `normalizeRoadmapCanvasConfig`.
- [ ] **T002** Wire `normalizeRoadmapCanvasConfig` into `saveCourseRoadmap` (`server/core-api/src/modules/roadmaps/roadmap_builder.service.ts`) before `toNullableJson` on create + update; throw `RoadmapSaveValidationError` on invalid background.
- [ ] **T003** Add `server/core-api/test/modules/roadmap_background.test.ts`: valid round-trip (default + chapters), `tintOpacity > 0.14` rejected, unsafe URL rejected, missing `background` unaffected, partial `canvasConfig` update preserves existing `background`.
- [ ] **T004** Run `pnpm --filter @jahat/core-api test`.

## Phase 2: Flutter Model & Cache
- [ ] **T005** Add `BiomeBackgroundVariant.resolveSvgUrl({required bool isDark})` and keep `resolveUrl` raster-first in `apps/jahat_app/lib/models/roadmap/roadmap_model.dart`.
- [ ] **T006** Add `TerrainCache.loadSvgUrl(String url)` using `DefaultCacheManager` + `flutter_svg` (`vg.loadPicture(SvgBytesLoader(bytes), null)` → `toImage(1659, 948)`), LRU `_put`, graceful `null` on failure; preserve `maxBiomes = 3` in `apps/jahat_app/lib/services/world/terrain_cache.dart`.
- [ ] **T007** Add `apps/jahat_app/test/roadmap_background_resolution_test.dart`: resolution order (chapter override → default → null), light/dark URL selection, SVG fallback URL, tint clamp `0–0.14`, `RoadmapDetail.toJson`/`fromJson` round-trip of `canvasConfig.background`.

## Phase 3: Flutter Page Wiring
- [ ] **T008** In `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart`, stop calling `_scheduleCustomBackgroundSync` from `_buildWorldMapScroll`; move sync trigger to provider listener / `didChangeDependencies` / chapter change.
- [ ] **T009** Derive active chapter id from `_selectedChapterId` or the active roadmap node's `chapterId` before resolving variant.
- [ ] **T010** Add SVG fallback state (`_requestedCustomSvgUrl` / `_activeCustomSvgUrl`) using `TerrainCache.loadSvgUrl` when raster URL absent; request-token cancellation; fallback to bundled `Biome` on error; no bare spinner.
- [ ] **T011** Verify `WorldMapPainter`/`WorldMapCanvas` need no changes (SVG rasterized to `ui.Image`), `0.14` tint clamp and `JahatMood.arena` terrain skip intact.

## Phase 4: Verification
- [ ] **T012** Run `flutter analyze` and `flutter test test/roadmap_background_resolution_test.dart` in `apps/jahat_app`.
- [ ] **T013** Run core-api test suite and confirm admin save → learner fetch round-trip matches Flutter resolution.
