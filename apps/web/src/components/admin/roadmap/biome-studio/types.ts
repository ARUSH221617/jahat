export const ROADMAP_GEOMETRY = {
  canonicalWidth: 1659,
  canonicalHeight: 948,
  biomeAspectRatio: 1659 / 948,
  nodeHitboxSize: 80,
  nodeWaveOffsetY: 18.75,
  baselineYRatio: 0.42,
  maxAmbientTintOpacity: 0.14,
  petBottomOffset: 84,
  safeZones: {
    hud: { yMin: 0, yMax: 160 },
    upperHorizon: { yMin: 160, yMax: 310 },
    corridor: { yMin: 310, yMax: 490 },
    midground: { yMin: 490, yMax: 790 },
    bottomSafe: { yMin: 790, yMax: 948 },
  },
} as const;

export type BiomeSourceType = "ai_image" | "svg_agent" | "upload" | "preset";

export interface BiomeValidationStats {
  bytes: number;
  elements: number;
  paths: number;
  gradients: number;
  filters: number;
}

export interface BiomeSeamReport {
  pass: boolean;
  meanDelta: number;
  maxDelta: number;
  worstYSegments: Array<{ yStart: number; yEnd: number; delta: number }>;
}

export interface BiomeCorridorReport {
  pass: boolean;
  corridorClutterScore: number;
  hudClutterScore: number;
  avgLuminance: number;
  recommendations: string[];
}

export interface BiomeDarkAndTintReport {
  pass: boolean;
  contrastNotes: string[];
}

export interface BiomeValidationReport {
  valid: boolean;
  score?: number;
  errors: string[];
  warnings: string[];
  stats?: BiomeValidationStats;
  seam?: BiomeSeamReport;
  corridor?: BiomeCorridorReport;
  darkAndTint?: BiomeDarkAndTintReport;
  darkValidation?: {
    valid: boolean;
    errors: string[];
    warnings: string[];
    stats?: BiomeValidationStats;
  } | null;
  darkSeam?: BiomeSeamReport | null;
  darkCorridor?: BiomeCorridorReport | null;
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

export interface RoadmapBackgroundConfig {
  source?: BiomeSourceType;
  default?: BiomeAssetVariant | null;
  chapters?: Record<string, BiomeAssetVariant>;
}

export type BiomeScope = "default" | "chapter";

export interface BiomeStylePreset {
  key: string;
  labelFa: string;
  labelEn: string;
  promptHint: string;
  defaultTint: string;
}

export const BIOME_STYLE_PRESETS: BiomeStylePreset[] = [
  {
    key: "valley",
    labelFa: "دره پاستلی ملایم",
    labelEn: "Soft Pastel Valley",
    promptHint:
      "soft pastel rolling valley at morning light, gentle teal and sage hills, calm sky gradient, serene Persian garden atmosphere",
    defaultTint: "#2D38C8",
  },
  {
    key: "coast",
    labelFa: "بندر ساحلی",
    labelEn: "Coastal Harbor",
    promptHint:
      "calm turquoise coastal harbor at dawn, distant layered cliffs, soft misty horizon, peaceful flat sea band in the middle",
    defaultTint: "#0E7490",
  },
  {
    key: "desert",
    labelFa: "تنگه کویری",
    labelEn: "Desert Canyon",
    promptHint:
      "warm minimalist desert canyon at golden hour, smooth layered sandstone dunes, soft peach haze, tranquil flat horizon band",
    defaultTint: "#B45309",
  },
  {
    key: "highland",
    labelFa: "ارتفاعات آلپ",
    labelEn: "Alpine Highlands",
    promptHint:
      "crisp alpine highlands with soft mist, distant snow-dusted peaks, muted pine silhouettes in the lower midground, clean sky",
    defaultTint: "#1D4ED8",
  },
  {
    key: "ruins",
    labelFa: "خرابه‌های باستانی",
    labelEn: "Ancient Ruins",
    promptHint:
      "serene ancient Persian stone arches and weathered terraces in soft atmospheric haze, gentle moss accents, calm dusk lighting",
    defaultTint: "#4F46E5",
  },
  {
    key: "citadel",
    labelFa: "دژ و ارگ",
    labelEn: "Citadel Fortress",
    promptHint:
      "atmospheric distant citadel silhouette on smooth terraces, twilight indigo and warm lantern glow far below, quiet mid-band sky",
    defaultTint: "#4338CA",
  },
  {
    key: "minimal",
    labelFa: "مینیمال کم‌کنتراست",
    labelEn: "Minimal Low-Contrast",
    promptHint:
      "ultra-clean minimal low-contrast geometric landscape, flat soft paper-cut layers, subtle atmospheric gradients, zero clutter",
    defaultTint: "#334155",
  },
];

export const COMPOSITION_GUARDRAILS =
  "wide 16:9 horizontal seamless tileable panoramic background illustration, left and right edges match seamlessly for horizontal wrapping, calm uncluttered low-frequency middle horizontal band between 33% and 52% height for UI stepping-stone nodes, open soft sky in top 17%, no text, no letters, no numbers, no UI elements, no buttons, no nodes, no drawn path, no characters";

export function clampTintOpacity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), ROADMAP_GEOMETRY.maxAmbientTintOpacity);
}

export function svgToDataUrl(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, "%27")
    .replace(/"/g, "%22");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}
