# Implementation Plan: Dual-Mode Roadmap Biome Studio (AI Image + AI SVG Biome Agent)

**Branch**: `004-ai-biome-background-studio` | **Date**: 2026-12-15 | **Spec**: [spec.md](file:///d:/arush/jahat/specs/004-ai-biome-background-studio/spec.md)

## Summary

Add a Dual-Mode Biome Background Studio to the Admin Roadmap Builder (`apps/web`) supporting:
1. **Mode A — AI Image Generator & Editor** (raster path via `/api/admin/generate-image` + S3, producing WebP/PNG tiles).
2. **Mode B — AI SVG Biome Architect Agent** (`server/ai-service`) using `@resvg/resvg-js` + `sharp` (or WebP encoder) with an exact shared `RoadmapGeometrySpec`, generating **both light and dark SVG palettes in one run**, running deterministic validation/seam/corridor/contrast tests, and saving verified `.svg` sources + pre-rasterized WebP tiles to S3.
3. **Zero-migration V1 persistence** in `Roadmap.canvasConfig.background` supporting both `default` and `chapters[chapterId]` overrides.
4. **Flutter runtime rendering** using server pre-rasterized WebP assets cached on disk and decoded into `TerrainCache` (LRU cap = 3 `ui.Image` entries) with offline fallback to bundled `Biome` assets.

---

## Technical Context

- **Shared Contract**: `packages/shared-types` (new `roadmap-geometry.ts` exporting `ROADMAP_GEOMETRY_SPEC` and `RoadmapBackgroundConfig` types).
- **AI Service**: `server/ai-service` (Fastify 5, `ModelProviderManager`, new `@resvg/resvg-js` + WebP encoding via `sharp`, SSE streaming route module `/ai/v1/biome-agent`).
- **Admin Web**: `apps/web` (Next.js 16, React 19, Tailwind CSS v4, shadcn/ui, `RoadmapBuilderClient.tsx`, `RoadmapSidebarPalette.tsx`, proxy RBAC in `apps/web/src/proxy.ts`).
- **Core API**: `server/core-api` (Prisma `Roadmap.canvasConfig` JSON — no migration required for V1).
- **Flutter Client**: `apps/jahat_app` (Flutter 3.x, `TerrainCache`, `WorldMapPainter`, `RoadmapPage`, `RoadmapDetail`, local disk cache via `path_provider` / `flutter_cache_manager`).
- **Storage**: S3 isolated under `${userId}/roadmaps/${courseId}/biomes/`.

---

## Project Structure (New & Modified Files)

### 1. Shared Types (`packages/shared-types`)
- **NEW** `packages/shared-types/src/roadmap-geometry.ts` — canonical `ROADMAP_GEOMETRY_SPEC` (`1659×948`, safe zones, wave/node/stroke constants, tint cap `0.14`, LRU cap `3`), `BiomeAssetVariant`, `BiomeValidationReport`, and `RoadmapBackgroundConfig` Zod/TS types.
- **EDIT** `packages/shared-types/src/index.ts` — export `roadmap-geometry.ts`.

### 2. AI Service (`server/ai-service`)
- **EDIT** `server/ai-service/package.json` — add `@resvg/resvg-js` and `sharp` (if not already present) for headless SVG → PNG/WebP rasterization and pixel analysis.
- **NEW** `server/ai-service/src/agents/biome-architect/geometry.ts` — builds agent system context from `ROADMAP_GEOMETRY_SPEC` + optional course/chapter context.
- **NEW** `server/ai-service/src/agents/biome-architect/sanitizer.ts` — strict XML parsing, forbidden-tag/attribute stripping (`<script>`, `<foreignObject>`, `on*`, external `href`/`url()`), `viewBox="0 0 1659 948"` enforcement, and byte/element budgets.
- **NEW** `server/ai-service/src/agents/biome-architect/tools.ts` — implements the 7 mandatory tools:
  1. `get_roadmap_geometry`
  2. `validate_svg`
  3. `render_preview` (`single` | `tiled` | `overlay`, light/dark)
  4. `test_seamless_edges` (left `x: 0..4` vs right `x: 1655..1658` pixel delta)
  5. `test_corridor_readability` (edge density & luminance variance for `y: 310–490` and HUD `y: 0–160`)
  6. `test_dark_and_tint` (validates at `tintOpacity = 0.14` for light & dark variants)
  7. `save_biome_artifact` (rasterizes light + dark WebP, uploads `.svg` + `.webp` to S3 under `${userId}/roadmaps/${courseId}/biomes/`)
- **NEW** `server/ai-service/src/agents/biome-architect/runner.ts` — bounded tool-calling loop (`maxIterations = 5`, `timeout = 90s`), generates **both light & dark palettes in one run**, emits SSE events for tool calls, diagnostics, and preview frames.
- **NEW** `server/ai-service/src/api/biome-agent/index.ts` — Fastify routes:
  - `POST /ai/v1/biome-agent/generate` (SSE)
  - `POST /ai/v1/biome-agent/edit` (SSE)
  - `POST /ai/v1/biome-agent/validate` (JSON)
  - `POST /ai/v1/biome-agent/save` (JSON)
- **EDIT** `server/ai-service/src/main.ts` — register `biomeAgentRoutes` at `/ai/v1/biome-agent`.

### 3. Admin Web (`apps/web`)
- **EDIT** `apps/web/src/app/api/admin/generate-image/route.ts` — forward `size: "16:9"`, `outputFormat`, and optional `referenceImage` + `editInstruction` for Mode A image editing.
- **NEW** `apps/web/src/app/api/admin/courses/[id]/roadmap/biome/route.ts` — authenticated proxy to `server/ai-service` (`/generate`, `/edit`, `/validate`, `/save`) with S3 user-prefix isolation.
- **EDIT** `apps/web/src/proxy.ts` — register `/api/admin/courses/:id/roadmap/biome` with `hasPerm("courses.access")`.
- **EDIT** `apps/web/src/lib/validations/roadmap.ts` — extend `canvasConfig` validation schema for `background.default` and `background.chapters`.
- **NEW** `apps/web/src/components/admin/roadmap/biome-studio/BiomeStudioModal.tsx` — main dual-mode modal (`AI Image`, `AI SVG Agent`, `Upload / Reset`) with scope switcher (**Whole Roadmap** vs **Chapter Override**).
- **NEW** `apps/web/src/components/admin/roadmap/biome-studio/BiomePreviewCanvas.tsx` — live interactive preview supporting:
  - Toggleable **Roadmap Geometry Overlay** (`HUD`, `node wave at baselineY=42%`, `80×80 nodes`, `Bezier path`, `pet dock`),
  - **Seamless Tile Seam Toggle (`tile | tile`)** with horizontal RTL scroll scrubber,
  - **Light / Dark** toggle & **Ambient Tint slider (`0–0.14`)**.
- **NEW** `apps/web/src/components/admin/roadmap/biome-studio/BiomeImageTab.tsx` — Mode A prompt, style presets, guardrail injection, generate/edit actions, candidate history.
- **NEW** `apps/web/src/components/admin/roadmap/biome-studio/BiomeSvgAgentTab.tsx` — Mode B prompt, SSE progress timeline of agent tool calls, structured Test Report, LTR-isolated SVG Code Inspector (`dir="ltr"` / `<bdi>`), manual **Re-run Tests**, follow-up edit loop.
- **EDIT** `apps/web/src/components/admin/roadmap/RoadmapSidebarPalette.tsx` — add **«پس‌زمینه و بایوم»** button in «ابزارهای هوشمند چیدمان».
- **EDIT** `apps/web/src/app/(admin)/admin/courses/[id]/roadmap/RoadmapBuilderClient.tsx` — wire `BiomeStudioModal` to `canvasConfig.background` state and save flow.

### 4. Flutter Client (`apps/jahat_app`)
- **EDIT** `apps/jahat_app/lib/models/roadmap/roadmap_model.dart` — add lightweight `RoadmapBackgroundConfig` helper/parser for `canvasConfig['background']` (`default` + `chapters[chapterId]`).
- **EDIT** `apps/jahat_app/lib/services/world/terrain_cache.dart` — add URL-keyed disk + GPU LRU cache (still capped at `maxBiomes = 3`) using `flutter_cache_manager` (already in `pubspec.yaml`), returning `ui.Image?` with fallback to bundled `Biome` asset.
- **EDIT** `apps/jahat_app/lib/widgets/roadmap/world_map_painter.dart` — accept optional pre-decoded `ui.Image? customTerrainImage` / `previousCustomTerrainImage` (keeping `ambientOpacity` clamped to `<= 0.14` and `JahatMood.arena` skipping terrain).
- **EDIT** `apps/jahat_app/lib/widgets/roadmap/world_map_canvas.dart` — thread custom terrain images through to `WorldMapPainter`.
- **EDIT** `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart` — resolve active biome WebP URL from `chapters[chapterId]` → `default` → bundled `Biome`, picking `darkRasterUrl` when `isDark` (falling back to `rasterUrl`), warming `TerrainCache` asynchronously with zero bare spinners.

---

## Phased Rollout

1. **Phase 1 — Foundation & Shared Contract**: `packages/shared-types/src/roadmap-geometry.ts` + validation schemas in `apps/web/src/lib/validations/roadmap.ts`.
2. **Phase 2 — AI SVG Biome Agent (`server/ai-service`)**: Install `@resvg/resvg-js` & `sharp`, implement sanitizer, 7 tools, bounded dual-palette runner, SSE routes, unit tests for sanitizer/seam/corridor tools.
3. **Phase 3 — Admin API & Proxy RBAC (`apps/web`)**: Enhance `/api/admin/generate-image` for `16:9`/edit, add `/api/admin/courses/[id]/roadmap/biome` proxy, register in `apps/web/src/proxy.ts`.
4. **Phase 4 — Admin Biome Studio UI (`apps/web`)**: Build `BiomeStudioModal`, `BiomePreviewCanvas`, `BiomeImageTab`, `BiomeSvgAgentTab`, wire into `RoadmapSidebarPalette.tsx` and `RoadmapBuilderClient.tsx`.
5. **Phase 5 — Flutter Runtime & Offline Cache (`apps/jahat_app`)**: Extend `RoadmapDetail`, `TerrainCache` (disk + GPU LRU cap = 3), `WorldMapPainter`, `WorldMapCanvas`, and `RoadmapPage` for per-chapter overrides & light/dark WebP switching.
6. **Phase 6 — Verification & Graph Sync**: Run unit tests in `server/ai-service`, typecheck/build in `apps/web`, `flutter analyze` & widget/unit tests in `apps/jahat_app`.
