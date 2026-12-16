# Feature Specification: Roadmap Biome Studio — Patch & UX Upgrade (Per-Run AI Model Selector)

**Feature Branch**: `006-biome-studio-ux-upgrade`  
**Created**: 2026-12-17  
**Status**: Draft  
**Scope**: `apps/web` (Admin Biome Studio UI, Model Discovery API, `generateImage`), `server/ai-service` (Biome Architect Agent)  
**Depends on**: `004-ai-biome-background-studio`, `005-roadmap-background-delivery`

---

## 1. Context & Problem Statement

In the Admin Roadmap Builder (`/admin/courses/[id]/roadmap`), the **Biome Background Studio** (`BiomeStudioModal.tsx`) provides two AI-powered creation tabs:
1. **AI Image Creator** (`BiomeImageTab.tsx` → `POST /api/admin/generate-image` → `generateImage()` in `apps/web/src/lib/ai/generate-image.ts`)
2. **AI SVG Creator** (`BiomeSvgAgentTab.tsx` → `POST /api/admin/courses/[id]/roadmap/biome` → `server/ai-service` `/ai/v1/biome-agent/{generate,edit}`)

Meanwhile, global AI model routing is configured in `/admin/settings/models` (`ModelMatrixForm.tsx` → `db.modelRoutingConfig`), which defines global defaults per task—specifically **`image_gen`** (for AI Image) and **`svg_gen`** (for AI SVG).

### Current Gaps
1. **No Per-Run Model Selector in Biome Studio:** Neither `BiomeImageTab` nor `BiomeSvgAgentTab` lets the admin pick an AI model for the current generation/edit run. Admins must leave the Roadmap Builder and mutate global settings in `/admin/settings/models` just to test a different model.
2. **Image API Ignores Per-Run Model:** `POST /api/admin/generate-image` and `generateImage()` always read `db.modelRoutingConfig` (`taskName: "image_gen"`) and do not accept an optional `model` parameter.
3. **SVG Agent Global Default Disconnect:** `server/ai-service` (`biome-agent/index.ts` & `runner.ts`) already accepts an optional `model` field, but `BiomeSvgAgentTab` never sends one, and when `model` is omitted, `ai-service` falls back to `ModelProviderManager`'s env default instead of the global `svg_gen` config in `ModelRoutingConfig`.
4. **Permission Mismatch for Model Discovery:** `getDynamicModels()` in `apps/web/src/app/(admin)/admin/settings/models/actions.ts` requires `ai.access` or `settings.access`, whereas Roadmap Builder admins may only hold `courses.access`.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 — Per-Run AI Model Selector in AI Image Creator (Priority: P1) 🎯 MVP

An administrator opens the Biome Studio → **«تصویر هوشمند (AI Image)»** tab (`BiomeImageTab.tsx`) and sees an **AI Model Selector** positioned cleanly in the generation controls. By default it is set to **«پیش‌فرض سیستم»** (showing the active global `image_gen` model name in a subtle `<bdi dir="ltr">` badge). The admin can optionally pick any image-capable model for the current generation or edit run without changing the global `image_gen` setting.

**Why this priority**: Image models vary significantly in style, speed, and cost; admins need to experiment per biome without affecting other content pipelines.

**Independent Test**: Open Biome Studio → AI Image tab, select a non-default image model, generate a biome image, verify the request uses that model, then open `/admin/settings/models` and confirm `image_gen` is unchanged.

**Acceptance Scenarios**:
1. **Given** an admin with `courses.access` opens the AI Image tab, **When** the model list finishes loading, **Then** the selector defaults to **«پیش‌فرض سیستم»** (displaying the current `image_gen` primary model if configured) and lists discovered image-capable models (`capabilities.imageOutput === true`) grouped by provider.
2. **Given** the admin selects a specific model (e.g. `openai/gpt-image-1`) and clicks **«تولید تصویر»** or **«ویرایش با AI»**, **When** `POST /api/admin/generate-image` runs, **Then** `generateImage()` uses the selected model for that run only and does **not** update `db.modelRoutingConfig`.
3. **Given** the admin leaves the selector on **«پیش‌فرض سیستم»** (or resets to it), **When** generating/editing, **Then** `generateImage()` uses the global `image_gen` routing config as before.
4. **Given** a candidate is generated, **When** it is added to the candidate history strip, **Then** the model ID used for that candidate is recorded on the candidate metadata and shown as a compact badge.

---

### User Story 2 — Per-Run AI Model Selector in AI SVG Creator (Priority: P1) 🎯 MVP

An administrator opens the Biome Studio → **«معمار برداری (AI SVG Agent)»** tab (`BiomeSvgAgentTab.tsx`) and sees an **AI Model Selector** filtered to text/code/reasoning models (matching the `svg_gen` task filter in `ModelMatrixForm.tsx`). Selecting a model applies only to the current **«ساخت با ایجنت SVG»** (`generate`) or **«اعمال ویرایش»** (`edit`) run and never overrides the global `svg_gen` setting.

**Why this priority**: SVG generation quality depends heavily on code/reasoning and optional vision capabilities; admins need per-run model choice (e.g. switching to a stronger reasoning/vision model for complex biomes) while keeping global defaults intact.

**Independent Test**: Open Biome Studio → AI SVG Agent tab, pick a specific model from the selector, run SVG generation, verify `POST /api/admin/courses/[id]/roadmap/biome` forwards `model` to `server/ai-service`, and confirm `db.modelRoutingConfig` (`svg_gen`) is untouched.

**Acceptance Scenarios**:
1. **Given** an admin opens the AI SVG Agent tab, **When** models load, **Then** the selector defaults to **«پیش‌فرض سیستم»** (showing the global `svg_gen` primary model if configured) and lists non-image, non-`webFetch`-only, non-search-only models grouped by provider, with capability badges (Reasoning, Tools, Context Window) matching `ModelSelect`.
2. **Given** the admin selects a specific model and runs `generate` or `edit`, **When** the SSE stream starts, **Then** the `model` parameter is sent to `/api/admin/courses/[id]/roadmap/biome` → `ai-service` `runBiomeArchitectAgent`, and the timeline logs which model is executing the run.
3. **Given** the admin keeps **«پیش‌فرض سیستم»**, **When** `generate` or `edit` runs without an explicit `model`, **Then** the BFF proxy resolves `svg_gen.primaryModelName` from `db.modelRoutingConfig` (if set) and forwards it to `ai-service` (falling back to `ai-service` provider defaults if `svg_gen` is unconfigured).
4. **Given** a run is in progress (`isBusy` / `isRunning`), **Then** the model selector is disabled to prevent mid-run confusion.

---

### User Story 3 — Resilient 4-State Model Discovery & RTL UX Polish (Priority: P2)

Model discovery in the Biome Studio works reliably for any admin with `courses.access`, follows the 4-state UI policy (Skeleton shimmer, Empty, Error with retry, Offline/fallback), and isolates English model identifiers cleanly inside the Persian RTL interface.

**Why this priority**: Prevents permission errors for course editors without `settings.access` and eliminates raw spinners or RTL text-direction glitches.

**Independent Test**: Test with a user having only `courses.access` (no `settings.access`), and simulate slow/failing model discovery to verify shimmer, error+retry, and fallback to global default.

**Acceptance Scenarios**:
1. **Given** model discovery is in flight, **When** the modal opens, **Then** the selector renders a `Skeleton` shimmer placeholder (never a bare `CircularProgressIndicator` / unstyled spinner).
2. **Given** model discovery fails or the user is offline, **When** the error occurs, **Then** an inline retry action is shown and the admin can still run generation using **«پیش‌فرض سیستم»** without being blocked.
3. **Given** no active AI providers or matching models are configured, **Then** a clear Persian empty state explains that no models are available and links to `/admin/settings/models` (when permitted).
4. **Given** model IDs contain slashes and hyphens (e.g. `google/gemini-2.5-pro`), **Then** every model identifier is wrapped in `<bdi dir="ltr">` inside the RTL layout.

---

### Edge Cases

- **No Override Persistence Across Sessions/Tabs:** Closing and reopening `BiomeStudioModal` (or switching courses) resets or keeps only ephemeral studio state; `db.modelRoutingConfig` is **never** written by Biome Studio.
- **Invalid/Unavailable Per-Run Model:** If a selected per-run model fails on the provider, the API returns a clear actionable error (never silently mutates global settings).
- **Concurrent / Aborted Runs:** Aborting an SSE SVG agent run (`handleStop`) re-enables the model selector immediately.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (No Global Mutation):** Selecting a model in `BiomeImageTab` or `BiomeSvgAgentTab` MUST apply strictly to the current generation/edit request and MUST NOT modify `db.modelRoutingConfig` (`image_gen` or `svg_gen`).
- **FR-002 (Global Default Preservation):** Both selectors MUST include a default **«پیش‌فرض سیستم»** option (`value = "__global__"` / `undefined` in request payload) that displays the current global `primaryModelName` for `image_gen` / `svg_gen` as a hint.
- **FR-003 (Scoped Model Discovery Endpoint):** Provide `GET /api/admin/ai/biome-models` registered in `apps/web/src/proxy.ts` with `hasPerm("courses.access")`, returning:
  - `imageModels`: discovered models where `isImageModel(m.value, m.capabilities)` is true
  - `svgModels`: discovered text/code models matching `ModelMatrixForm` text/svg filtering
  - `defaults`: `{ imageGen: string | null, svgGen: string | null }` read from `db.modelRoutingConfig`.
- **FR-004 (Image Generation Override):** Extend `generateImageSchema` and `GenerateImageOptions` in `apps/web/src/lib/ai/generate-image.ts` and `POST /api/admin/generate-image/route.ts` with optional `model?: string`. When `model` is provided, `generateImage()` MUST attempt that model first/exclusively for the run without altering `ModelRoutingConfig`.
- **FR-005 (SVG Agent Override & Default Resolution):** `BiomeSvgAgentTab.tsx` MUST send `model` (when non-default) to `POST /api/admin/courses/[id]/roadmap/biome`. When `model` is omitted on `generate`/`edit`, the BFF route MUST resolve `svg_gen.primaryModelName` from `db.modelRoutingConfig` (if non-empty) and pass it upstream to `server/ai-service`.
- **FR-006 (Shared UI Component):** Reuse/adapt `ModelSelect` + `groupModels` (`apps/web/src/components/agent/model-select.tsx`) with RTL layout, `<bdi dir="ltr">` model IDs, capability badges, and 4-state handling (Skeleton shimmer, Empty, Error + retry, Disabled while running).
- **FR-007 (Run Attribution):** Record the model used on generated `ImageCandidate` items and `BiomeSvgAgentTab` timeline/candidates so admins can compare outputs across models.

### Key Entities

- **`ModelRoutingConfig` (existing Prisma model):** Read-only source of global defaults (`taskName`: `"image_gen"`, `"svg_gen"`). Never written by Biome Studio.
- **`AIProvider` (existing Prisma model):** Source of active providers for `fetchProviderModels()`.
- **`ImageCandidate` / `SvgCandidate` (client state):** Extended with optional `modelUsed?: string` for UI attribution.

---

## 4. Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001:** 100% of per-run model selections in AI Image and AI SVG tabs execute using the chosen model while leaving `db.modelRoutingConfig` (`image_gen`, `svg_gen`) completely unchanged.
- **SC-002:** Admins with `courses.access` (without `settings.access`) can load available models in Biome Studio with zero `401`/`403` errors.
- **SC-003:** Model selector UI implements all 4 states (Skeleton shimmer, Empty, Error with retry, and fallback to global default) with `<bdi dir="ltr">` isolation on all model slugs.
- **SC-004:** Unit/integration tests cover `generateImage({ model })` override behavior, `/api/admin/ai/biome-models` filtering/permissions, and `BiomeSvgAgentTab`/`BiomeImageTab` payload forwarding.

---

## 5. Assumptions & Out of Scope

- **Assumptions:** Global model routing continues to be managed exclusively in `/admin/settings/models`. `server/ai-service` `ModelProviderManager.executeWithFallback(op, requestedModel)` supports passing any valid model string from the active provider.
- **Out of Scope (for this first spec):**
  - Saving per-course preferred models to the database.
  - Editing global fallback chains or reasoning-effort sliders inside Biome Studio (those remain in `/admin/settings/models`).
  - Further Biome Studio layout/canvas UX upgrades (to be specified in subsequent `006+` or follow-up specs).
