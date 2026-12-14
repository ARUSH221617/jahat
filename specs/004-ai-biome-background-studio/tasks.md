# Tasks: Dual-Mode Roadmap Biome Studio (AI Image + AI SVG Biome Agent)

**Spec**: [spec.md](file:///d:/arush/jahat/specs/004-ai-biome-background-studio/spec.md) | **Plan**: [plan.md](file:///d:/arush/jahat/specs/004-ai-biome-background-studio/plan.md)

## Phase 1: Foundation & Shared Contract
- [x] **T001** Create `packages/shared-types/src/roadmap-geometry.ts` with canonical `ROADMAP_GEOMETRY_SPEC` (`1659×948`, safe zones, wave/node/stroke/tint/LRU constants) and `RoadmapBackgroundConfig` types (`default` + `chapters`).
- [x] **T002** Export `roadmap-geometry.ts` from `packages/shared-types/src/index.ts`.
- [x] **T003** Extend `apps/web/src/lib/validations/roadmap.ts` to validate `canvasConfig.background` (`source`, `default`, `chapters`, `tintOpacity <= 0.14`).

## Phase 2: AI SVG Biome Architect Agent (`server/ai-service`)
- [x] **T004** Add `@resvg/resvg-js` and `sharp` to `server/ai-service/package.json` and install dependencies.
- [x] **T005** Implement `server/ai-service/src/agents/biome-architect/geometry.ts` to inject exact `ROADMAP_GEOMETRY_SPEC` and course/chapter context into agent prompts.
- [x] **T006** Implement `server/ai-service/src/agents/biome-architect/sanitizer.ts` (strict XML check, block `<script>`, `<foreignObject>`, `on*`, external refs, enforce `viewBox="0 0 1659 948"`, byte/element budgets).
- [x] **T007** Implement `server/ai-service/src/agents/biome-architect/tools.ts` with all 7 tools: `get_roadmap_geometry`, `validate_svg`, `render_preview`, `test_seamless_edges`, `test_corridor_readability`, `test_dark_and_tint`, and `save_biome_artifact` (dual light + dark `.svg` and WebP upload to S3 under `${userId}/roadmaps/${courseId}/biomes/`).
- [x] **T008** Implement `server/ai-service/src/agents/biome-architect/runner.ts` bounded agent loop (`maxIterations = 5`, `timeout = 90s`) generating **light + dark palettes in one run** with SSE progress streaming.
- [x] **T009** Add Fastify routes in `server/ai-service/src/api/biome-agent/index.ts` (`/generate`, `/edit`, `/validate`, `/save`) and register in `server/ai-service/src/main.ts`.
- [x] **T010** Write unit tests for `sanitizer.ts`, `test_seamless_edges`, and `test_corridor_readability`.

## Phase 3: Admin API & Proxy RBAC (`apps/web`)
- [x] **T011** Extend `apps/web/src/app/api/admin/generate-image/route.ts` to forward `size: "16:9"`, `outputFormat`, and optional image-edit parameters (`referenceImage`, `editInstruction`).
- [x] **T012** Create `apps/web/src/app/api/admin/courses/[id]/roadmap/biome/route.ts` authenticated SSE/JSON proxy to `server/ai-service` (`/ai/v1/biome-agent/*`).
- [x] **T013** Register `/api/admin/courses/:id/roadmap/biome` in `apps/web/src/proxy.ts` with `hasPerm("courses.access")`.

## Phase 4: Admin Biome Studio UI (`apps/web`)
- [x] **T014** Build `BiomePreviewCanvas.tsx` (geometry overlay toggle for HUD, `baselineY = 42%` node wave, `80×80` nodes, Bezier path, pet dock; `tile | tile` seam toggle with RTL horizontal scroll; light/dark toggle; tint slider clamped `0–0.14`).
- [x] **T015** Build `BiomeImageTab.tsx` (Mode A prompt + style presets, auto-appended composition guardrails, generate + AI edit loop, candidate history, skeleton shimmer loading, error retry).
- [x] **T016** Build `BiomeSvgAgentTab.tsx` (Mode B prompt, SSE tool-call timeline, structured Test Report, LTR-isolated SVG code editor with `dir="ltr"` / `<bdi>`, manual **Re-run Tests**, follow-up edit prompt).
- [x] **T017** Build `BiomeStudioModal.tsx` combining Mode A, Mode B, Upload/Reset, and **Whole Roadmap vs Chapter Override** scope selector.
- [x] **T018** Add **«پس‌زمینه و بایوم»** action in `RoadmapSidebarPalette.tsx` and wire `BiomeStudioModal` + `canvasConfig.background` persistence in `RoadmapBuilderClient.tsx`.

## Phase 5: Flutter Runtime & Offline Caching (`apps/jahat_app`)
- [x] **T019** Add `RoadmapBackgroundConfig` parsing in `apps/jahat_app/lib/models/roadmap/roadmap_model.dart` (`default` + `chapters[chapterId]` resolution with light/dark WebP URLs).
- [x] **T020** Extend `TerrainCache` (`apps/jahat_app/lib/services/world/terrain_cache.dart`) with URL-keyed disk caching (`flutter_cache_manager`) + GPU LRU cap of `3` `ui.Image` entries and graceful fallback.
- [x] **T021** Update `WorldMapPainter` and `WorldMapCanvas` to render optional custom WebP `ui.Image` tiles (preserving `srcTrim`, RTL flip, `ambientOpacity <= 0.14`, `400ms` slide transitions, and `JahatMood.arena` exclusion).
- [x] **T022** Update `RoadmapPage` (`apps/jahat_app/lib/pages/roadmap/roadmap_page.dart`) to resolve active chapter override → course default → bundled `Biome` asset, switch light/dark WebP reactively, and handle loading/offline/error states with zero bare spinners.

## Phase 6: Verification
- [x] **T023** Run `server/ai-service` tests and build verification.
- [x] **T024** Run `apps/web` TypeScript check & production build check for touched admin routes/components.
- [x] **T025** Run `flutter analyze` and roadmap tests in `apps/jahat_app`.
