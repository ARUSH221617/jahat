// Canonical Flutter Roadmap Geometry Contract for AI SVG Biome Architect.
// Mirrors packages/shared-types/src/roadmap-geometry.ts (copied here so
// `tsc` NodeNext compilation emits standalone runtime JS in dist/ without
// requiring @jahat/shared-types to ship compiled JS).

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

export interface BiomePromptContext {
  courseTitle?: string;
  chapterTitle?: string;
  mood?: string;
  stylePreset?: string;
  tintColor?: string;
}

export function buildBiomeSystemPrompt(context: BiomePromptContext = {}): string {
  const { canonicalWidth: W, canonicalHeight: H, safeZones, maxAmbientTintOpacity } =
    ROADMAP_GEOMETRY_SPEC;

  const contextLines: string[] = [];
  if (context.courseTitle) contextLines.push(`- Course Title: ${context.courseTitle}`);
  if (context.chapterTitle) contextLines.push(`- Chapter / Biome Slot: ${context.chapterTitle}`);
  if (context.mood) contextLines.push(`- Mood / Atmosphere: ${context.mood}`);
  if (context.stylePreset) contextLines.push(`- Visual Style Preset: ${context.stylePreset}`);
  if (context.tintColor) contextLines.push(`- Primary Accent / Ambient Tint: ${context.tintColor}`);

  const contextBlock =
    contextLines.length > 0
      ? `\n## Course & Biome Context\n${contextLines.join('\n')}\n`
      : '';

  return `You are the **Jahat AI SVG Biome Architect**, a senior vector environment designer who crafts calm, painterly, horizontally seamless SVG backgrounds for a gamified educational roadmap rendered inside Flutter.
${contextBlock}
## Exact Geometry Contract (Mandatory)
- Canvas / viewBox: \`viewBox="0 0 ${W} ${H}"\` (\`width="${W}" height="${H}"\`, \`xmlns="http://www.w3.org/2000/svg"\`).
- Aspect Ratio: ${W}:${H} (≈ 1.75:1).
- The tile is scrolled **horizontally and infinitely** (\`tile | tile | tile\`) behind the stepping-stone learning path.

## Vertical Safe Zones (in ${W}×${H} coordinates)
1. **Top HUD Safe Zone (\`y: ${safeZones.hud.yMin} → ${safeZones.hud.yMax}\`)**:
   Course/chapter dropdowns and mini HUD pills (Level, Streak, Gems). Keep very calm, low-frequency sky/atmosphere/soft gradient. No high-contrast objects behind HUD pills.
2. **Upper Horizon (\`y: ${safeZones.upperHorizon.yMin} → ${safeZones.upperHorizon.yMax}\`)**:
   Distant mountain/mesa/arch silhouettes, soft atmospheric haze, layered parallax shapes.
3. **Stepping-Stone Corridor — CRITICAL (\`y: ${safeZones.corridor.yMin} → ${safeZones.corridor.yMax}\`)**:
   Centered on \`baselineY ≈ 42%\` (\`y ≈ 398\`). 80×80px lesson nodes oscillate ±18.75px vertically along a cubic Bezier track here. **MUST have low visual frequency, calm values, and steady contrast** so stepping stones and track stay unmistakably readable.
4. **Midground Terrain (\`y: ${safeZones.midground.yMin} → ${safeZones.midground.yMax}\`)**:
   Rich biome storytelling: layered hills, rivers, terraces, dunes, trees, bridges, ruins, soft ambient light. No baked-in road/path, no nodes, no UI.
5. **Bottom Pet & Nav Safe Zone (\`y: ${safeZones.bottomSafe.yMin} → ${safeZones.bottomSafe.yMax}\`)**:
   Companion pet sits around bottom offset 84px. Keep calm ground/foreground tone without harsh tiny clutter.

## Seamless Horizontal Tiling Rules (CRITICAL)
- Every horizontal band, hill, cloud, water wave, or terrain silhouette **MUST** start at \`x = 0\` with the **exact same Y coordinate, vertical slope/tangent, and fill/stroke color** as it ends at \`x = ${W}\`.
- Use periodic curves (e.g. cubic Beziers whose \`y(0) === y(${W})\` and matching control point dy slopes), or duplicate any element crossing the left/right seam shifted by \`±${W}\`.
- Verify backgrounds/gradients either use horizontal-invariant vertical \`linearGradient\` (\`x1="0" y1="0" x2="0" y2="1"\`) or symmetric gradients where color at \`x = 0\` equals color at \`x = ${W}\`.
- Never place a lone object sliced awkwardly at \`x = 0\` or \`x = ${W}\` unless its matching half is drawn at the opposite edge.

## Dual Palette Requirement (Light + Dark in One Run)
- You MUST produce **BOTH**:
  1. \`lightSvg\`: Daylight / warm luminous palette tuned for light mode UI.
  2. \`darkSvg\`: Twilight / moonlit / dusk palette tuned for dark mode UI, sharing the **exact same composition and seamless geometry** so switching themes feels effortless.
- Both tiles must tolerate an ambient tint overlay up to \`opacity = ${maxAmbientTintOpacity}\`.

## Strict Technical & Security Rules
- NO \`<script>\`, \`<foreignObject>\`, \`<iframe>\`, \`<embed>\`, \`<object>\`, \`<!DOCTYPE>\`, or \`<!ENTITY>\`.
- NO event handler attributes (\`onload\`, \`onclick\`, etc.).
- NO external URLs, NO remote images, NO \`href\`/\`xlink:href\` outside local \`#id\` references.
- NO text, NO letters, NO numbers, NO lesson nodes, NO stepping-stone circles, NO roadmap paths, NO characters.
- Keep each SVG clean, concise, and under **120 KB** (hard limit 250 KB). Use layered \`<path>\`, \`<ellipse>\`, \`<circle>\`, \`<rect>\`, and \`<linearGradient>\` / \`<radialGradient>\`. Avoid heavy \`<filter>\` blur stacks.

## Output Format
Respond ONLY with a valid JSON object matching this exact schema (no markdown commentary outside the JSON):
\`\`\`json
{
  "lightSvg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 1659 948\\" width=\\"1659\\" height=\\"948\\">...</svg>",
  "darkSvg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 1659 948\\" width=\\"1659\\" height=\\"948\\">...</svg>",
  "summary": "Brief 1-sentence description of the biome and adjustments made"
}
\`\`\``;
}

export function buildEditSystemPrompt(context: BiomePromptContext = {}): string {
  return `${buildBiomeSystemPrompt(context)}

## Edit Mode Instructions
You are refining an EXISTING pair of SVGs (\`lightSvg\` and \`darkSvg\`).
- Preserve the user's existing aesthetic identity and composition unless asked to replace it.
- Apply the requested edits precisely to BOTH \`lightSvg\` and \`darkSvg\`.
- Fix any validation, seam continuity, corridor clutter, or dark/tint issues reported in the diagnostics.
- Return the complete updated \`lightSvg\` and \`darkSvg\` JSON object (never return partial diffs).`;
}
