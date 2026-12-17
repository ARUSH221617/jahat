# Tasks: Roadmap Biome Studio — Per-Run AI Model Selector

**Spec**: [spec.md](file:///d:/arush/jahat/specs/006-biome-studio-ux-upgrade/spec.md) | **Plan**: [plan.md](file:///d:/arush/jahat/specs/006-biome-studio-ux-upgrade/plan.md)

## Phase 1: Scoped Model Discovery & Proxy
- [x] **T001** Extract/import `fetchProviderModels` cleanly into a server helper (avoiding `"use server"` bundling issues if needed) and create `apps/web/src/lib/ai/biome-models.ts` exporting `getBiomeStudioModels()` that queries active `db.aIProvider` rows, splits `imageModels` and `svgModels` matching `ModelMatrixForm.tsx`, and reads `defaults: { imageGen, svgGen }` from `db.modelRoutingConfig`.
- [x] **T002** Create `apps/web/src/app/api/admin/ai/biome-models/route.ts` (`GET`, `force-dynamic`) checking `auth()` (`401`) and `hasPermission(role, "courses.access")` (`403`) and returning `getBiomeStudioModels()`.
- [x] **T003** Register `/api/admin/ai/biome-models` in `apps/web/src/proxy.ts` with `hasPerm("courses.access")`.

## Phase 2: Backend Per-Run Model Routing
- [x] **T004** Extend `generateImageSchema` and `GenerateImageOptions` in `apps/web/src/lib/ai/generate-image.ts` with `model?: string`; when provided, use `[opts.model.trim()]` as `modelCandidates` for that run without modifying `db.modelRoutingConfig`.
- [x] **T005** Update `apps/web/src/app/api/admin/generate-image/route.ts` to accept optional `model` in JSON body and forward it to `generateImage()`.
- [x] **T006** Update `apps/web/src/app/api/admin/courses/[id]/roadmap/biome/route.ts` so `generate` and `edit` actions forward explicit `payload.model` when present, or resolve `svg_gen.primaryModelName` from `db.modelRoutingConfig` when omitted.

## Phase 3: Biome Studio UI & Run Attribution
- [x] **T007** Create `apps/web/src/components/admin/roadmap/biome-studio/BiomeModelSelector.tsx` reusing `groupModels`, `isReasoningModel`, and `formatContextWindow` from `@/components/agent/model-select`, with `"__global__"` («پیش‌فرض سیستم») default, `<bdi dir="ltr">` model IDs, capability badges, and 4-state UI (`Skeleton` shimmer, empty state, error with retry + non-blocking fallback, disabled while running).
- [x] **T008** Update `apps/web/src/components/admin/roadmap/biome-studio/BiomeStudioModal.tsx` to fetch `/api/admin/ai/biome-models` on open (with retry & abort cleanup) and pass `imageModels`, `svgModels`, `defaults`, `modelsLoading`, `modelsError`, and `onRetryModels` to both tabs.
- [x] **T009** Update `apps/web/src/components/admin/roadmap/biome-studio/BiomeImageTab.tsx` to render `BiomeModelSelector`, pass non-default `model` to `POST /api/admin/generate-image`, and store/display `modelUsed` on `ImageCandidate` items.
- [x] **T010** Update `apps/web/src/components/admin/roadmap/biome-studio/BiomeSvgAgentTab.tsx` to render `BiomeModelSelector` (disabled during `isRunning`), pass non-default `model` to `POST /api/admin/courses/[id]/roadmap/biome`, log active model in the timeline, and store/display `modelUsed` on `SvgCandidate` items.

## Phase 4: Verification & Tests
- [x] **T011** Add unit tests in `apps/web/src/lib/ai/__tests__/biome-models.test.ts` and `apps/web/src/lib/ai/__tests__/generate-image-override.test.ts` covering model filtering, `defaults` read-only lookup, and `generateImage({ model })` override without `modelRoutingConfig` mutation.
- [x] **T012** Add route test for `POST /api/admin/courses/[id]/roadmap/biome` verifying `courses.access` RBAC, explicit `model` forwarding, and `svg_gen` fallback resolution.
- [x] **T013** Run `pnpm --filter @jahat/web lint`, `pnpm --filter @jahat/web test`, and `graphify update .` to verify all checks pass and the knowledge graph is up to date.
