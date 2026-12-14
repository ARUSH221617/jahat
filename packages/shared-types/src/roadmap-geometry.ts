// Authoritative Flutter Roadmap Geometry Contract & Biome Background Types
// Mirrors:
//   - apps/jahat_app/lib/pages/roadmap/roadmap_layout_constants.dart
//   - apps/jahat_app/lib/pages/roadmap/roadmap_page.dart
//   - apps/jahat_app/lib/widgets/roadmap/world_map_painter.dart
//   - apps/jahat_app/lib/services/world/terrain_cache.dart

export const ROADMAP_GEOMETRY_SPEC = {
  canonicalWidth: 1659,
  canonicalHeight: 948,
  biomeAspectRatio: 1659 / 948,
  nodeSpacingX: 100,
  horizontalPadding: 100,
  minTotalWidthPadding: 180,
  waveAmplitude: 25,
  nodeWaveOffsetY: 18.75,
  nodeHitboxSize: 80,
  zoomClamp: { min: 0.6, max: 1.5 },
  pathTrackStrokeWidth: 6,
  pathProgressStrokeWidth: 4,
  maxAmbientTintOpacity: 0.14,
  biomeTransitionMs: 400,
  terrainCacheMaxBiomes: 3,
  srcTrimPx: 0.5,
  petBottomOffset: 84,
  baselineYRatio: 0.42,
  baselineYMin: 160,
  baselineYMax: 320,
  safeZones: {
    hud: { yMin: 0, yMax: 160 },
    upperHorizon: { yMin: 160, yMax: 310 },
    corridor: { yMin: 310, yMax: 490 },
    midground: { yMin: 490, yMax: 790 },
    bottomSafe: { yMin: 790, yMax: 948 },
  },
} as const;

export type RoadmapGeometrySpec = typeof ROADMAP_GEOMETRY_SPEC;

export interface RoadmapNodePosition {
  index: number;
  x: number;
  y: number;
}

export interface ComputeRoadmapNodePositionsOptions {
  nodeCount: number;
  viewportWidth: number;
  viewportHeight: number;
  zoom?: number;
  isRtl?: boolean;
}

export function clampRoadmapZoom(zoom: number): number {
  const { min, max } = ROADMAP_GEOMETRY_SPEC.zoomClamp;
  return Math.min(Math.max(zoom, min), max);
}

export function computeRoadmapTotalWidth(
  viewportWidth: number,
  nodeCount: number,
  zoom = 1
): number {
  const minViewportWidth = viewportWidth * 1.35;
  const contentWidth =
    (ROADMAP_GEOMETRY_SPEC.minTotalWidthPadding +
      nodeCount * ROADMAP_GEOMETRY_SPEC.nodeSpacingX) *
    zoom;
  return Math.max(minViewportWidth, contentWidth);
}

export function computeRoadmapCanvasWidth(
  totalWidth: number,
  viewportHeight: number
): number {
  return Math.max(
    totalWidth,
    viewportHeight * ROADMAP_GEOMETRY_SPEC.biomeAspectRatio
  );
}

export function computeRoadmapCanvasHeight(canvasWidth: number): number {
  return canvasWidth / ROADMAP_GEOMETRY_SPEC.biomeAspectRatio;
}

export function computeRoadmapBaselineY(viewportHeight: number): number {
  const raw = viewportHeight * ROADMAP_GEOMETRY_SPEC.baselineYRatio;
  return Math.min(
    Math.max(raw, ROADMAP_GEOMETRY_SPEC.baselineYMin),
    ROADMAP_GEOMETRY_SPEC.baselineYMax
  );
}

export function computeRoadmapNodePositions({
  nodeCount,
  viewportWidth,
  viewportHeight,
  zoom = 1,
  isRtl = true,
}: ComputeRoadmapNodePositionsOptions): RoadmapNodePosition[] {
  const safeCount = Math.max(0, Math.floor(nodeCount));
  const totalWidth = computeRoadmapTotalWidth(viewportWidth, safeCount, zoom);
  const canvasWidth = computeRoadmapCanvasWidth(totalWidth, viewportHeight);
  const baselineY = computeRoadmapBaselineY(viewportHeight);
  const { horizontalPadding, nodeSpacingX, nodeWaveOffsetY } =
    ROADMAP_GEOMETRY_SPEC;

  const positions: RoadmapNodePosition[] = [];
  for (let i = 0; i < safeCount; i++) {
    const offset = horizontalPadding + i * nodeSpacingX * zoom;
    const x = isRtl ? canvasWidth - offset : offset;
    const y = baselineY + (i % 2 === 0 ? nodeWaveOffsetY : -nodeWaveOffsetY);
    positions.push({ index: i, x, y });
  }
  return positions;
}

// -------------------------------------------------------------
// Biome Background Studio & Persistence Types
// -------------------------------------------------------------

export type BiomeSourceType = "ai_image" | "svg_agent" | "upload" | "preset";

export interface BiomeValidationReport {
  valid: boolean;
  score?: number;
  errors: string[];
  warnings: string[];
  stats?: {
    bytes: number;
    elements: number;
    paths: number;
    gradients: number;
    filters: number;
  };
  seam?: {
    pass: boolean;
    meanDelta: number;
    maxDelta: number;
    worstYSegments: Array<{ yStart: number; yEnd: number; delta: number }>;
  };
  corridor?: {
    pass: boolean;
    corridorClutterScore: number;
    hudClutterScore: number;
    avgLuminance: number;
    recommendations: string[];
  };
  darkAndTint?: {
    pass: boolean;
    contrastNotes: string[];
  };
}

export interface BiomeAssetVariant {
  source?: BiomeSourceType;
  presetKey?: string | null;
  svgUrl?: string | null;
  rasterUrl?: string | null;
  darkSvgUrl?: string | null;
  darkRasterUrl?: string | null;
  tintColor?: string | null;
  tintOpacity?: number | null;
  prompt?: string | null;
  validationScore?: number | null;
  validationReport?: BiomeValidationReport | null;
  version?: number | null;
  updatedAt?: string | null;
}

export type RoadmapBackgroundChapterConfig = BiomeAssetVariant;

export interface RoadmapBackgroundConfig {
  source?: BiomeSourceType;
  default?: BiomeAssetVariant | null;
  chapters?: Record<string, RoadmapBackgroundChapterConfig>;
}

export interface RoadmapCanvasConfig {
  zoom?: number;
  panX?: number;
  panY?: number;
  background?: RoadmapBackgroundConfig | null;
  [key: string]: unknown;
}
