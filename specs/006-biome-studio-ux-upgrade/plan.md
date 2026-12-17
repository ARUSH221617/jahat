# Implementation Plan: Roadmap Biome Studio — Per-Run AI Model Selector

**Branch**: `006-biome-studio-ux-upgrade` | **Date**: 2026-12-17 | **Spec**: [spec.md](file:///d:/arush/jahat/specs/006-biome-studio-ux-upgrade/spec.md)

## Summary

Add a non-mutating, per-run AI Model Selector to both creation tabs of the Admin Roadmap Biome Studio (`BiomeImageTab` and `BiomeSvgAgentTab`) with `courses.access`-scoped model discovery, global `image_gen` / `svg_gen` default fallback, run attribution on generated candidates/timeline, and 4-state RTL-safe UI:
1. **Scoped Model Discovery (`GET /api/admin/ai/biome-models`)**: Discovers active provider models using `fetchProviderModels()`, splits them into `imageModels` and `svgModels` using the same capability filters as `ModelMatrixForm`, and reads `defaults: { imageGen, svgGen }` from `db.modelRoutingConfig` (read-only). Registered in `src/proxy.ts` with `hasPerm("courses.access")`.
2. **Per-Run Model Execution**:
   - `generateImage()` and `POST /api/admin/generate-image` accept an optional `model` parameter and attempt it for that run without writing `db.modelRoutingConfig`.
   - `POST /api/admin/courses/[id]/roadmap/biome` forwards explicit `model` on `generate`/`edit`, and when omitted, resolves `svg_gen.primaryModelName` from `db.modelRoutingConfig` before calling `server/ai-service`.
3. **Biome Studio UI (`BiomeModelSelector` + Tab Integration)**: Reuses `groupModels`, `isReasoningModel`, and `formatContextWindow` from `@/components/agent/model-select` with a **«پیش‌فرض سیستم»** (`__global__`) option, `<bdi dir="ltr">` model slugs, 4-state handling (`Skeleton` shimmer, empty state, error with retry + non-blocking fallback, disabled while running), and `modelUsed` attribution on candidates and timeline entries.

---

## Technical Context

- **Web App (`apps/web`)**: Next.js 16, React 19, Tailwind CSS v4, shadcn/ui, Prisma 6 (`db.aIProvider`, `db.modelRoutingConfig`), `zod`, Jest (`pnpm --filter @jahat/web test`).
- **Existing Model Discovery & Helpers**:
  - `apps/web/src/app/(admin)/admin/settings/models/actions.ts` exports `fetchProviderModels(provider)` and `getDynamicModels()` (currently gated by `requireAdmin()`).
  - `apps/web/src/components/agent/model-select.tsx` exports `groupModels`, `isImageModel`, `isSearchModel`, `isFetchModel`, `isReasoningModel`, `formatContextWindow`.
  - `apps/web/src/app/(admin)/admin/settings/models/components/ModelMatrixForm.tsx` defines the canonical `image_gen` and `svg_gen` model filters.
- **AI Service (`server/ai-service`)**: `/ai/v1/biome-agent/{generate,edit}` already accepts optional `model?: string` in the request payload and forwards it to `runBiomeArchitectAgent`.

---

## Project Structure (Modified & New Files)

### 1. Model Discovery & Proxy (`apps/web`)
- **NEW** `apps/web/src/lib/ai/biome-models.ts` — server-only helper `getBiomeStudioModels()`:
  - queries active `db.aIProvider` records and runs `Promise.allSettled(providers.map(fetchProviderModels))`;
  - deduplicates by `${provider}:${value}` and filters:
    - `imageModels`: `isImageModel(m.value, m.capabilities)`
    - `svgModels`: `!isImageModel(m.value, m.capabilities) && !m.capabilities?.webFetch && !isSearchModelOnly(m)` (matching `ModelMatrixForm.tsx` text/svg task filter)
  - reads `db.modelRoutingConfig` for `taskName: { in: ["image_gen", "svg_gen"] }` to return `defaults: { imageGen: string | null, svgGen: string | null }`.
- **NEW** `apps/web/src/app/api/admin/ai/biome-models/route.ts` — `GET` handler:
  - checks `auth()` (`401` if unauthenticated) and `hasPermission(role, "courses.access")` (`403` if unauthorized);
  - returns `{ imageModels, svgModels, defaults }` with `dynamic = "force-dynamic"`.
- **EDIT** `apps/web/src/proxy.ts` — register `/api/admin/ai/biome-models` with `hasPerm("courses.access")`.

### 2. Per-Run Image & SVG Agent Execution (`apps/web`)
- **EDIT** `apps/web/src/lib/ai/generate-image.ts`:
  - add `model: z.string().optional()` to `generateImageSchema` and `model?: string` to `GenerateImageOptions`;
  - when `opts.model?.trim()` is provided, use `[opts.model.trim()]` as `modelCandidates` (instead of overriding with `configuredPrimary` / `liveDiscoveredModels` / `configuredFallbacks`) and never write `db.modelRoutingConfig`.
- **EDIT** `apps/web/src/app/api/admin/generate-image/route.ts`:
  - extract optional `model` string from request JSON and pass to `generateImage(...)` when non-empty.
- **EDIT** `apps/web/src/app/api/admin/courses/[id]/roadmap/biome/route.ts`:
  - on `generate` / `edit` actions, if `payload.model` is omitted or empty, query `db.modelRoutingConfig.findUnique({ where: { taskName: "svg_gen" } })` and inject `primaryModelName` (if non-empty) as `upstreamBody.model`;
  - when `payload.model` is provided, forward it unchanged to `server/ai-service`.

### 3. Biome Studio UI & Attribution (`apps/web`)
- **NEW** `apps/web/src/components/admin/roadmap/biome-studio/BiomeModelSelector.tsx`:
  - props: `models: ModelOption[]`, `value: string` (`"__global__"` default), `onChange: (value: string) => void`, `defaultModelName?: string | null`, `loading: boolean`, `error: string | null`, `onRetry: () => void`, `disabled?: boolean`, `label?: string`;
  - **Loading state**: renders `Skeleton` shimmer placeholder (no bare spinner);
  - **Error state**: renders compact Persian error banner with inline retry button while keeping **«پیش‌فرض سیستم»** selectable so generation is never blocked;
  - **Empty state**: renders clear Persian message with optional link to `/admin/settings/models`;
  - **Loaded state**: grouped by provider via `groupModels()`, **«پیش‌فرض سیستم»** (`__global__`) option at top showing active global default in `<bdi dir="ltr">`, capability badges (`Reasoning`, `Tools`, context window via `formatContextWindow`), and `<bdi dir="ltr">` around all model IDs.
- **EDIT** `apps/web/src/components/admin/roadmap/biome-studio/BiomeStudioModal.tsx`:
  - fetch `GET /api/admin/ai/biome-models` when `isOpen` becomes `true` (with abort cleanup and `reloadModels` retry handler);
  - pass `imageModels`, `svgModels`, `defaults`, `modelsLoading`, `modelsError`, and `onRetryModels` to `BiomeImageTab` and `BiomeSvgAgentTab`.
- **EDIT** `apps/web/src/components/admin/roadmap/biome-studio/BiomeImageTab.tsx`:
  - add `selectedModel` state defaulting to `"__global__"` and render `BiomeModelSelector`;
  - send `model: selectedModel` in `POST /api/admin/generate-image` only when `selectedModel !== "__global__"`;
  - extend `ImageCandidate` with `modelUsed?: string` and display a compact `<bdi dir="ltr">` badge on generated candidates.
- **EDIT** `apps/web/src/components/admin/roadmap/biome-studio/BiomeSvgAgentTab.tsx`:
  - add `selectedModel` state defaulting to `"__global__"` and render `BiomeModelSelector` (disabled while `isRunning`);
  - send `model: selectedModel` in `POST /api/admin/courses/[id]/roadmap/biome` (`generate` / `edit`) only when `selectedModel !== "__global__"`;
  - log active model in timeline (`status` entry) and record `modelUsed?: string` on `SvgCandidate`.

### 4. Tests (`apps/web`)
- **NEW** `apps/web/src/lib/ai/__tests__/biome-models.test.ts` — unit tests for `getBiomeStudioModels()` filtering (`imageModels` vs `svgModels`), deduplication, and read-only `defaults`.
- **NEW** `apps/web/src/lib/ai/__tests__/generate-image-override.test.ts` — unit tests verifying `generateImage({ model })` uses the explicit model without mutating `db.modelRoutingConfig`.
- **NEW** `apps/web/src/app/api/admin/courses/[id]/roadmap/biome/__tests__/route.test.ts` (or equivalent Jest route test) — verifies `courses.access` RBAC, explicit `model` forwarding, and `svg_gen` fallback resolution when `model` is omitted.

---

## Phased Rollout

1. **Phase 1 — Discovery & Proxy**: `biome-models.ts`, `GET /api/admin/ai/biome-models`, `proxy.ts` registration.
2. **Phase 2 — Backend Per-Run Model Routing**: `generate-image.ts`, `/api/admin/generate-image/route.ts`, `/api/admin/courses/[id]/roadmap/biome/route.ts`.
3. **Phase 3 — Biome Studio UI & Attribution**: `BiomeModelSelector.tsx`, `BiomeStudioModal.tsx`, `BiomeImageTab.tsx`, `BiomeSvgAgentTab.tsx`.
4. **Phase 4 — Verification & Tests**: Jest unit/integration tests, `pnpm --filter @jahat/web lint`, `pnpm --filter @jahat/web test`, and `graphify update .`.

---

## Risks / Trade-offs

- **Reusing `fetchProviderModels` from `actions.ts`**: `actions.ts` has `"use server"` at the top; importing `fetchProviderModels` into a route/lib may trigger Next.js Server Action bundling constraints. If so, extract `fetchProviderModels` into `apps/web/src/lib/ai/model-discovery.ts` and re-export/import from both `actions.ts` and `biome-models.ts`.
- **Per-run model unavailability on provider**: When an explicit `model` is passed to `generateImage()`, failing fast with an actionable provider error is preferable to silently falling back to `image_gen` (which would mislead the user about which model produced the image).
- **Modal re-open state**: Keeping `selectedModel` local to `BiomeImageTab` / `BiomeSvgAgentTab` resets cleanly when `BiomeStudioModal` unmounts/closes, ensuring no accidental persistence or global mutation.
