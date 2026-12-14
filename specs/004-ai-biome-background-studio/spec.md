# Feature Specification: Dual-Mode Roadmap Biome Studio (AI Image + AI SVG Biome Agent)

**Feature Branch**: `004-ai-biome-background-studio`  
**Created**: 2026-12-15  
**Status**: Approved — Decisions Locked  
**Scope**: `apps/web` (Admin Roadmap Builder), `server/ai-service` (SVG Biome Agent + Tooling), `server/core-api` (Persistence / API), `apps/jahat_app` (Roadmap Runtime & Caching)

---

## 1. Overview & Motivation

Administrators currently have a visual roadmap builder (`RoadmapBuilderClient.tsx`) for arranging course nodes, while the Flutter roadmap screen (`roadmap_page.dart`) displays hardcoded mock static PNG biome assets (`valley`, `coast`, `desert`, `highland`, `ruins`, `citadel`).

This specification introduces a **Dual-Mode Biome Background Studio** inside the Admin Roadmap Builder, offering two complementary creation workflows sharing the same exact geometry contract and preview canvas:

1. **Mode A — AI Image Generator & Editor (Raster Path)**: Text-to-image generation and iterative image-to-image editing via the existing `/api/admin/generate-image` pipeline, persisted to S3.
2. **Mode B — AI SVG Biome Architect Agent (Code/Vector Path)**: A dedicated AI agent hosted in `server/ai-service` that writes **clean, horizontally seamless, geometry-aware SVG code** for the roadmap background, using an iterative **generate → validate → render/preview → test → refine** loop powered by explicit tools.

Why the SVG Agent matters alongside image generation:
- **Exact geometric alignment**: Every layer, horizon line, calm stepping-stone corridor, and parallax band is positioned mathematically against the Flutter roadmap's exact coordinate system.
- **True seamless horizontal tiling**: Left edge (`x = 0`) and right edge (`x = 1659`) can be verified programmatically to match in height, slope, and color.
- **Crisp scaling & tiny payload**: Vector biomes are typically 5–40 KB (vs. 1–3 MB PNGs), cache instantaneously for offline mode, and never blur on desktop/tablet screens.
- **Safe & editable**: Deterministic XML/SVG sanitized against scripts/XSS, editable directly by admins or via follow-up AI instructions.

---

## 2. Exact Flutter Roadmap Geometry Contract (`RoadmapGeometrySpec`)

All coordinates, safe zones, and tiling math below are extracted directly from the Flutter client:
- `apps/jahat_app/lib/pages/roadmap/roadmap_layout_constants.dart`
- `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart`
- `apps/jahat_app/lib/widgets/roadmap/world_map_painter.dart`
- `apps/jahat_app/lib/widgets/roadmap/roadmap_pet_agent.dart`

Both the **Admin Live Preview** and the **SVG Biome Agent's tools** MUST read this single canonical contract (recommended shared package export in `packages/shared-types` or `packages/api-contracts`).

### 2.1 Core Canvas & Aspect Ratio Constants

| Constant | Exact Value | Source | Meaning |
| :--- | :--- | :--- | :--- |
| `canonicalWidth` | `1659` | `roadmap_layout_constants.dart:16` | Reference tile width (SVG `viewBox` width) |
| `canonicalHeight` | `948` | `roadmap_layout_constants.dart:16` | Reference tile height (SVG `viewBox` height) |
| `biomeAspectRatio` | `1659 / 948` (`≈ 1.7500`) | `roadmap_layout_constants.dart:16` | Natural tile ratio (close to `16:9`) |
| `nodeSpacingX` | `100.0` | `roadmap_layout_constants.dart:10` | Horizontal distance between consecutive nodes (before zoom) |
| `horizontalPadding` | `100.0` | `roadmap_layout_constants.dart:11` | Start/end horizontal inset for first/last node |
| `minTotalWidthPadding` | `180.0` | `roadmap_layout_constants.dart:12` | Minimum width padding in `computeTotalWidth` |
| `waveAmplitude` | `25.0` | `roadmap_layout_constants.dart:13` | Base wave amplitude; actual node offset is `±0.75 * 25.0 = ±18.75px` |
| `nodeHitboxSize` | `80 × 80` (`dx - 40, dy - 40`) | `roadmap_page.dart:632-633` | Rendered stepping-stone button bounds |
| `zoomClamp` | `[0.6, 1.5]` (runtime viewer pinned to `1.0`) | `roadmap_layout_constants.dart:37`, `roadmap_page.dart:208` | `canvasConfig.zoom` range |
| `panX` | numeric (default `0.0`) | `roadmap_layout_constants.dart:40-43` | Chapter scroll target horizontal bias |
| `pathTrackStrokeWidth` | `6.0` (`StrokeCap.round`) | `world_map_painter.dart:31-32` | Base cubic Bezier connector width |
| `pathProgressStrokeWidth` | `4.0` (`StrokeCap.round`) | `world_map_painter.dart:35-36` | Completed path highlight width |
| `maxAmbientTintOpacity` | `0.14` | `world_map_painter.dart:173` | Hard ceiling for ambient tint overlay |
| `biomeTransitionMs` | `400` (`Curves.easeInOutCubic`) | `roadmap_page.dart:68`, `world_map_painter.dart:136` | Horizontal slide transition between biomes |
| `terrainCacheMaxBiomes` | `3` | `terrain_cache.dart:10` | Max decoded `ui.Image` entries in GPU LRU cache |
| `srcTrimPx` | `0.5` | `world_map_painter.dart:112` | Left/right sub-pixel seam trim applied on raster draws |
| `petBottomOffset` | `84.0` | `roadmap_page.dart:430` | Local companion pet vertical anchor from bottom |

### 2.2 Dynamic Formulas

```text
totalWidth   = max(viewportWidth * 1.35, (180 + nodeCount * 100) * zoom)
canvasWidth  = max(totalWidth, viewportHeight * (1659 / 948))
canvasHeight = canvasWidth / (1659 / 948)

baselineY    = clamp(viewportHeight * 0.42, 160.0, 320.0)
node_x(i)    = isRtl
                 ? canvasWidth - (100 + i * 100 * zoom)
                 : (100 + i * 100 * zoom)
node_y(i)    = baselineY + (i % 2 == 0 ? +18.75 : -18.75)

terrainH     = size.height + abs(bgOffset.dy)
scale        = terrainH / image.height
tileW        = image.width * scale
dirMult      = isRtl ? -1.0 : 1.0
rawShift     = (scrollOffset * dirMult) + transitionOffsetX - bgOffset.dx
shift        = ((rawShift % tileW) + tileW) % tileW
tilesNeeded  = ceil(size.width / tileW) + 2
```

### 2.3 Canonical SVG Safe Zones (in `1659 × 948` ViewBox Coordinates)

Because `WorldMapPainter` scales the tile vertically to cover the full canvas height, these vertical bands define where artwork must stay calm or expressive:

| Band | ViewBox Y Range | Normalized Ratio | Purpose / Visual Constraint |
| :--- | :--- | :--- | :--- |
| **Top HUD Safe Zone** | `y: 0 → 160` | `0% – 17%` | Course/Chapter dropdowns & mini HUD pills (Level, Streak, Gems). Keep low-frequency (open sky, soft clouds, gradient). |
| **Upper Horizon** | `y: 160 → 310` | `17% – 33%` | Distant silhouettes, mountains, arches, soft atmospheric haze. |
| **Stepping-Stone Corridor (Critical)** | `y: 310 → 490` | `33% – 52%` | Centered around `baselineY ≈ 42%` (`y ≈ 398`). **Nodes (`80×80` + `±18.75` wave) and Bezier path live here.** Must have low visual clutter and steady contrast so buttons and paths remain unmistakably readable. |
| **Midground Terrain** | `y: 490 → 790` | `52% – 83%` | Main biome storytelling: rivers, hills, ruins, dunes, trees, terraces, bridges (no baked-in path/nodes/text). |
| **Bottom Pet & Nav Safe Zone** | `y: 790 → 948` | `83% – 100%` | Companion pet dock (`bottom: 84`) and bottom navigation breathing room. Avoid tiny high-contrast noise or focal landmarks here. |

### 2.4 Rendering & Theme Rules
- **No baked-in UI**: Never draw stepping stones, lesson icons, paths, labels, text, or characters.
- **No `<script>` / external refs**: Strict SVG sanitization (no `<script>`, `onload`/`onclick`, `<foreignObject>`, external `href`, or embedded remote images).
- **Horizontal seamless wrap**: Any shape crossing `x = 0` or `x = 1659` MUST wrap cleanly (matching Y height, stroke/fill color, and tangent/slope across the seam).
- **Dark-mode friendliness**: Support optional `data-mode="light" | "dark"` palette tokens or a companion dark SVG / CSS variable palette; in `JahatMood.arena`, Flutter omits the terrain layer entirely.
- **Ambient tint compatibility**: Reserve tint opacity `<= 0.14` (`WorldMapPainter` enforces this hard clamp).

---

## 3. User Scenarios & Acceptance Testing *(mandatory)*

### User Story 1 — Dual-Mode Entry in Admin Roadmap Builder (Priority: P1)
An administrator opens `/admin/courses/[id]/roadmap` and launches the **Biome Background Studio** from `RoadmapSidebarPalette.tsx` (or the header toolbar). They can choose between two creation tabs:
- **«تصویر هوشمند (AI Image)»** — text-to-image & image-to-image editing.
- **«معمار برداری (AI SVG Agent)»** — code-based SVG generation with automated testing and live preview.

**Acceptance Scenarios**:
1. **Given** an authenticated admin with `courses.access` permission, **When** they open the Roadmap Builder and click **«پس‌زمینه و بایوم»**, **Then** the Biome Studio modal opens with tabs for `AI Image`, `AI SVG Agent`, `Upload / Reset`.
2. **Given** the admin switches target scope between **Whole Roadmap (Default)** and a specific **Chapter / Biome slot**, **Then** the active preview and saved target update accordingly.
3. **Given** an admin saves their chosen background, **When** they click **«ذخیره نقشه راه»**, **Then** the background metadata is persisted inside `Roadmap.canvasConfig.background` (or future dedicated column) and returned cleanly to the Flutter client.

### User Story 2 — Mode A: AI Image Generation & Editing (Priority: P1)
An administrator generates a `16:9` seamless background image from a Persian/English prompt and style preset, optionally iterates with AI edit instructions (e.g., *"make the middle band calmer"* or *"create a dark night version"*), inspects it with the roadmap overlay, and saves it.

**Acceptance Scenarios**:
1. **Given** a prompt and style preset, **When** the admin clicks **«تولید تصویر»**, **Then** the backend calls `generateImage()` with `size: "16:9"`, appends composition guardrails (seamless horizontal edges, calm `33%–52%` node corridor, no text/nodes/path), persists the result to S3 under `${userId}/`, and returns the URL.
2. **Given** an existing generated image, **When** the admin enters an edit instruction and clicks **«ویرایش با AI»**, **Then** the backend generates a refined revision while preserving history (undo/revert to previous candidate).
3. **Given** any failure or slow generation, **When** the request is running or fails, **Then** the UI follows the 4-state policy (skeleton shimmer, never a bare spinner; actionable error state with retry).

### User Story 3 — Mode B: AI SVG Biome Architect Agent with Test & Preview Tools (Priority: P1)
An administrator describes a biome (e.g., *"Persian coastal harbor at dawn with soft layered cliffs and calm turquoise horizon"*). A specialized **SVG Biome Agent** in `server/ai-service` generates clean SVG code tailored to the `1659 × 948` geometry contract, **runs automated validation & seam tests using its tools**, renders a live preview with node-band overlays, and iteratively fixes any detected issues before returning the final verified artifact.

**Acceptance Scenarios**:
1. **Given** a biome brief (prompt, mood preset, light/dark preference, optional chapter title), **When** the admin triggers **«ساخت با ایجنت SVG»**, **Then** `server/ai-service` executes a bounded tool-calling agent loop (e.g. max 5 iterations) and streams step-by-step progress (SSE) to the Admin UI.
2. **Given** the agent produces an SVG candidate, **When** it calls its **validation & seam test tools**, **Then** the tool reports structured pass/fail metrics (XML validity, security sanitization, `viewBox`, element/path budget, byte size, left/right seam continuity score, stepping-stone corridor clutter/contrast score, and rasterization success).
3. **Given** a test fails (e.g., missing `viewBox`, hard seam discontinuity at `x = 0` vs `x = 1659`, forbidden tag, or high clutter in `y: 310–490`), **When** the agent receives the structured diagnostics, **Then** it modifies the SVG and re-runs the test tool until all critical checks pass or the iteration budget is reached.
4. **Given** the agent completes (or pauses), **When** the admin views the result, **Then** they see:
   - Side-by-side **Rendered Preview** with toggleable **Roadmap Geometry Overlay** (`nodes`, `Bezier path`, `HUD safe zone`, `pet dock`),
   - **Seamless Tile Test (`tile | tile`)** with horizontal RTL scroll scrubber,
   - **Light / Dark mode** toggle and **Ambient Tint slider (0–14%)**,
   - **SVG Test Report** (all checks green/amber/red with exact metrics),
   - **Code Inspector** (read/edit SVG source with LTR isolation via `<bdi>` / `dir="ltr"` and manual **"Re-run Tests"** button).
5. **Given** the admin wants a tweak (e.g., *"add soft drifting clouds in the top sky and darken the midground slightly"*), **When** they send a follow-up edit prompt, **Then** the agent patches the existing SVG, re-validates, and appends a new version to the preview history.

### User Story 4 — Flutter Runtime Rendering & Offline Resilience (Priority: P2)
The Flutter app (`roadmap_page.dart`) renders the **server pre-rasterized WebP** background for both the course default and any **per-chapter override** (switching cleanly between light and dark WebP variants), with zero frame drops and full offline support. The `.svg` file remains the editable source of truth on the server.

**Acceptance Scenarios**:
1. **Given** a roadmap whose `canvasConfig.background` specifies a custom `rasterUrl` (and optional `darkRasterUrl`) at either `default` or `chapters[chapterId]` level, **When** `RoadmapPage` opens online, **Then** it displays the cached/default biome skeleton immediately (never a bare spinner), fetches and caches the target WebP on disk, and transitions smoothly.
2. **Given** the user switches chapters or brightness mode (light ↔ dark), **When** a chapter override exists, **Then** `WorldMapPainter` slides smoothly (`400ms`) to that chapter's WebP variant (light or dark); otherwise it falls back to `default`, then to the bundled `Biome` asset.
3. **Given** the user is offline after loading a course once, **When** they reopen `RoadmapPage`, **Then** the locally cached WebP renders identically without network errors.
4. **Given** a network failure or invalid remote asset, **When** loading fails, **Then** `TerrainCache` falls back gracefully to the matching bundled `Biome` asset or `moodTheme.surfaceSunken` gradient.
5. **Given** GPU memory constraints, **When** switching across multiple chapters with custom biomes, **Then** `TerrainCache` continues enforcing its LRU cap of `3` decoded `ui.Image` entries.

---

## 4. AI SVG Biome Agent Architecture (`server/ai-service`)

### 4.1 Location & Integration
- New Fastify route module registered in [main.ts](file:///d:/arush/jahat/server/ai-service/src/main.ts):
  - `POST /ai/v1/biome-agent/generate` — runs agent loop (SSE streaming events for tool calls, test reports, and preview updates).
  - `POST /ai/v1/biome-agent/edit` — iterates on an existing SVG candidate with follow-up instructions.
  - `POST /ai/v1/biome-agent/validate` — deterministic standalone validation & preview endpoint (used by both the agent and the Admin Code Inspector's "Re-run Tests" button).
- Uses existing `ModelProviderManager` (`server/ai-service/src/providers/index.ts`) for LLM calls with circuit-breaker/fallback support.
- Admin proxy routes in `apps/web/src/app/api/admin/courses/[id]/roadmap/biome/...` — MUST be registered in `apps/web/src/proxy.ts` with `hasPerm("courses.access")`.
- Any Redis client created for job/rate-limit state MUST attach an explicit `.on("error", ...)` listener.

### 4.2 Agent Toolset (Mandatory Tools)

| Tool Name | Purpose | Inputs | Structured Output |
| :--- | :--- | :--- | :--- |
| `get_roadmap_geometry` | Returns exact `RoadmapGeometrySpec` constants, viewBox (`1659×948`), safe zones, RTL rules, and current course's chapter/node count. | `{ courseId?, chapterId? }` | JSON contract matching Section 2 |
| `validate_svg` | Parses XML strictly, runs security sanitizer check (blocks `<script>`, event handlers, `<foreignObject>`, external `href`/`url()`), enforces `viewBox="0 0 1659 948"`, counts DOM nodes/gradients/filters, and checks byte size budget (`<= 120 KB` warning, `<= 250 KB` fail). | `{ svg }` | `{ valid, sanitizedSvg, errors[], warnings[], stats: { bytes, elements, paths, gradients, filters } }` |
| `render_preview` | Rasterizes the sanitized light and dark SVGs server-side via **`@resvg/resvg-js`** (and encodes WebP output) into buffers for **single tile**, **2× horizontal tiled seam strip**, and **overlay composite** (with mock HUD, stepping stones at `y ≈ 42%`, Bezier path, and pet dock). | `{ svg, darkSvg?, mode: "single" \| "tiled" \| "overlay", tintColor?, tintOpacity?, isDark? }` | `{ webpBase64, width, height, seamStripBase64?, overlayBase64? }` |
| `test_seamless_edges` | Compares left edge column (`x: 0..4`) vs right edge column (`x: 1655..1658`) on the rasterized tile and computes pixel RMSE / color delta + alpha continuity across the wrap seam. | `{ svg }` | `{ pass, meanDelta, maxDelta, worstYSegments[] }` |
| `test_corridor_readability` | Measures visual frequency (edge density / luminance variance) inside the critical **Stepping-Stone Corridor (`y: 310–490`)** and **Top HUD Zone (`y: 0–160`)**, plus contrast against light/dark node accents & primary path color. | `{ svg, isDark? }` | `{ pass, corridorClutterScore, hudClutterScore, avgLuminance, recommendations[] }` |
| `test_dark_and_tint` | Evaluates the tile under `tintOpacity = 0.14` (max allowed) and optional dark variant palette to confirm no washed-out or muddy banding. | `{ svg, darkSvg?, tintColor, tintOpacity }` | `{ pass, contrastNotes[] }` |
| `save_biome_artifact` | Uploads verified light & dark `.svg` sources **plus pre-rasterized WebP assets** (`1659×948` / `2×` optional) to S3 under `${userId}/roadmaps/${courseId}/biomes/...`. | `{ svg, darkSvg, metadata }` | `{ svgUrl, rasterUrl, darkSvgUrl, darkRasterUrl, previewUrl, hash }` |

> **Design Note on Visual Self-Check:** When a vision-capable model is configured in `ModelProviderManager`, the agent can inspect the `render_preview` (`tiled` + `overlay`) PNGs directly in its next turn to catch aesthetic flaws (floating cliffs, awkward clouds behind HUD pills, visible seam crease). When running with a text-only model, the deterministic numeric tools (`test_seamless_edges`, `test_corridor_readability`, `validate_svg`) still guarantee correctness.

### 4.3 Agent Loop Safety & Limits
- Max iterations per run: `5` (configurable via env).
- Per-run wall-clock timeout: `90s`.
- Hard sanitizer gate: an SVG that fails `validate_svg` (`valid === false`) **cannot** be saved or published.
- Full transparency: every tool call, diagnostic report, and iteration version is streamed to the Admin UI and inspectable.

---

## 5. Data Model & Storage Strategy

### Phase 1 — Zero Prisma Migration (`Roadmap.canvasConfig.background`)

Extend the existing JSON `canvasConfig` field on `Roadmap` (already validated by `roadmapSaveSchema` in [roadmap.ts](file:///d:/arush/jahat/apps/web/src/lib/validations/roadmap.ts)):

```json
{
  "zoom": 1.0,
  "panX": 0,
  "panY": 0,
  "background": {
    "source": "svg_agent",
    "default": {
      "svgUrl": "https://s3.../roadmaps/{courseId}/biomes/main.svg",
      "rasterUrl": "https://s3.../roadmaps/{courseId}/biomes/main.webp",
      "darkSvgUrl": null,
      "darkRasterUrl": null,
      "tintColor": "#2D38C8",
      "tintOpacity": 0.06,
      "prompt": "...",
      "validationScore": 96,
      "version": 1
    },
    "chapters": {
      "<chapterId>": {
        "source": "ai_image",
        "rasterUrl": "https://s3.../roadmaps/{courseId}/biomes/ch-1.webp",
        "tintColor": "#1F9D6B",
        "tintOpacity": 0.07
      }
    }
  }
}
```

### Phase 2 — Optional Reusable Biome Library
If teams want to share AI-generated biomes across multiple courses, introduce a dedicated `RoadmapBiomeTheme` table (`id`, `slug`, `titleFa`, `sourceType`, `svgUrl`, `rasterUrl`, `darkSvgUrl`, `darkRasterUrl`, `tintColor`, `tintOpacity`, `prompt`, `validationReport`, `createdById`, `createdAt`) and reference it from `CourseChapter` or `Roadmap`.

---

## 6. Security, Performance & Guardrail Checklist

- **Proxy / RBAC**: Register all new `/admin/*` and `/api/admin/*` routes in `apps/web/src/proxy.ts` with explicit `hasPerm(...)`.
- **S3 Isolation**: Prefix all uploads with `${userId}/` and respect `media.deleteDirect` / `media.editDirect` (otherwise route deletes through `MediaAction`).
- **SVG Sanitization**: Strip scripts, event handlers, `<foreignObject>`, external resource references, and entity expansions (billion laughs).
- **Redis Error Listener**: Any new Redis client (`createClient()`) in `server/ai-service` must register `.on("error", ...)`.
- **LTR Isolation**: SVG code editor, numeric seam metrics, and JSON geometry view inside RTL Admin UI MUST be wrapped in `dir="ltr"` / `<bdi>`.
- **4-State UI Policy**: Loading states use shimmer skeletons (never a bare full-page spinner); buttons may use bounded `20×20` spinners; Error states provide retry; Offline mode in Flutter uses cached local assets.
- **Flutter Performance Budget**: Pre-rasterized WebP/PNG fallback generated by `save_biome_artifact` lets `TerrainCache` keep decoding within the existing GPU LRU cap (`maxBiomes = 3`) and 3ms frame budget, while `svgUrl` enables crisp vector rendering where supported (`flutter_svg: ^2.0.7` is already in `pubspec.yaml`).

---

## 7. Finalized Decisions

| # | Decision | Choice |
| :--- | :--- | :--- |
| 1 | **Flutter runtime rendering** | Render **server pre-rasterized WebP** (`TerrainCache` LRU cap = 3); keep `.svg` as editable source of truth in S3. |
| 2 | **Dark mode generation** | Agent generates **both light and dark palettes in a single run** (`svg` + `darkSvg`, both validated and rasterized to WebP). |
| 3 | **Server-side SVG rasterizer** | Approved: install **`@resvg/resvg-js`** in `server/ai-service` (encode final tiles to WebP for Flutter). |
| 4 | **V1 scope** | Include **both course-level default biome and per-chapter overrides** (`canvasConfig.background.default` and `canvasConfig.background.chapters[chapterId]`) in V1. |
