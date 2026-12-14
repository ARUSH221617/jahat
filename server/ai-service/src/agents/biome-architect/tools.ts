import crypto from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ROADMAP_GEOMETRY_SPEC } from './geometry.js';
import { validateAndSanitizeSvg, type SvgValidationResult } from './sanitizer.js';

export interface SeamlessEdgeSegment {
  yStart: number;
  yEnd: number;
  delta: number;
}

export interface SeamlessEdgeTestResult {
  pass: boolean;
  meanDelta: number;
  maxDelta: number;
  worstYSegments: SeamlessEdgeSegment[];
}

export interface CorridorReadabilityResult {
  pass: boolean;
  corridorClutterScore: number;
  hudClutterScore: number;
  avgLuminance: number;
  recommendations: string[];
}

export interface DarkAndTintTestResult {
  pass: boolean;
  contrastNotes: string[];
}

export interface RenderPreviewInput {
  svg: string;
  darkSvg?: string;
  mode: 'single' | 'tiled' | 'overlay';
  tintColor?: string;
  tintOpacity?: number;
  isDark?: boolean;
}

export interface RenderPreviewResult {
  webpBase64: string;
  width: number;
  height: number;
  seamStripBase64?: string;
  overlayBase64?: string;
}

export interface SaveBiomeArtifactInput {
  svg: string;
  darkSvg?: string;
  metadata: {
    userId: string;
    courseId: string;
    chapterId?: string;
    prompt?: string;
    tintColor?: string;
    tintOpacity?: number;
  };
}

export interface SaveBiomeArtifactResult {
  svgUrl: string;
  rasterUrl: string;
  darkSvgUrl: string | null;
  darkRasterUrl: string | null;
  previewUrl: string;
  hash: string;
  bytes: {
    svg: number;
    webp: number;
    darkSvg: number;
    darkWebp: number;
  };
}

interface RawRaster {
  data: Buffer;
  width: number;
  height: number;
  channels: number;
}

function clampTintOpacity(opacity?: number): number {
  if (typeof opacity !== 'number' || !Number.isFinite(opacity)) return 0;
  return Math.min(Math.max(opacity, 0), ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity);
}

function sanitizeKeySegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'default';
}

function parseHexColor(hex?: string): { r: number; g: number; b: number } {
  const fallback = { r: 45, g: 56, b: 200 }; // #2D38C8
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return fallback;
}

function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rasterizeSvgToPng(svg: string, width: number): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: width,
    },
    font: {
      loadSystemFonts: false,
    },
  });
  return Buffer.from(resvg.render().asPng());
}

async function rasterizeSvgToRaw(svg: string, width: number): Promise<RawRaster> {
  const png = rasterizeSvgToPng(svg, width);
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return {
    data,
    width: info.width,
    height: info.height,
    channels: info.channels,
  };
}

function buildGeometryOverlaySvg(width: number, height: number): string {
  const scaleX = width / ROADMAP_GEOMETRY_SPEC.canonicalWidth;
  const scaleY = height / ROADMAP_GEOMETRY_SPEC.canonicalHeight;
  const { safeZones, baselineYRatio, nodeWaveOffsetY, nodeHitboxSize } = ROADMAP_GEOMETRY_SPEC;

  const hudH = Math.round(safeZones.hud.yMax * scaleY);
  const corridorTop = Math.round(safeZones.corridor.yMin * scaleY);
  const corridorBot = Math.round(safeZones.corridor.yMax * scaleY);
  const petTop = Math.round(safeZones.bottomSafe.yMin * scaleY);
  const baseY = Math.round(height * baselineYRatio);
  const waveY = nodeWaveOffsetY * scaleY;
  const nodeR = (nodeHitboxSize / 2) * scaleX * 0.9;

  // Compute sample nodes along the horizontal span
  const nodeCount = 7;
  const startX = width * 0.1;
  const stepX = (width * 0.8) / (nodeCount - 1);
  const nodes: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < nodeCount; i++) {
    nodes.push({
      x: startX + i * stepX,
      y: baseY + (i % 2 === 0 ? waveY : -waveY),
    });
  }

  let pathD = `M ${nodes[0].x.toFixed(1)} ${nodes[0].y.toFixed(1)}`;
  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];
    const midX = (prev.x + curr.x) / 2;
    pathD += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const nodeCircles = nodes
    .map(
      (n) =>
        `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${nodeR.toFixed(1)}" fill="rgba(255,255,255,0.28)" stroke="#2D38C8" stroke-width="2.5" stroke-dasharray="4 3"/>` +
        `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${(nodeR * 0.45).toFixed(1)}" fill="rgba(45,56,200,0.45)"/>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${hudH}" fill="rgba(59,130,246,0.14)" stroke="rgba(59,130,246,0.65)" stroke-width="1.5" stroke-dasharray="6 4"/>
  <rect x="${Math.round(width * 0.03)}" y="${Math.round(hudH * 0.25)}" width="${Math.round(width * 0.16)}" height="${Math.round(hudH * 0.36)}" rx="10" fill="rgba(255,255,255,0.55)" stroke="rgba(59,130,246,0.7)" stroke-width="1"/>
  <rect x="${Math.round(width * 0.72)}" y="${Math.round(hudH * 0.25)}" width="${Math.round(width * 0.25)}" height="${Math.round(hudH * 0.36)}" rx="10" fill="rgba(255,255,255,0.55)" stroke="rgba(59,130,246,0.7)" stroke-width="1"/>
  <rect x="0" y="${corridorTop}" width="${width}" height="${corridorBot - corridorTop}" fill="rgba(16,185,129,0.10)" stroke="rgba(16,185,129,0.75)" stroke-width="1.5" stroke-dasharray="8 5"/>
  <line x1="0" y1="${baseY}" x2="${width}" y2="${baseY}" stroke="rgba(16,185,129,0.55)" stroke-width="1" stroke-dasharray="3 4"/>
  <path d="${pathD}" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="6" stroke-linecap="round"/>
  <path d="${pathD}" fill="none" stroke="#2D38C8" stroke-width="3" stroke-linecap="round"/>
  ${nodeCircles}
  <rect x="0" y="${petTop}" width="${width}" height="${height - petTop}" fill="rgba(245,158,11,0.12)" stroke="rgba(245,158,11,0.7)" stroke-width="1.5" stroke-dasharray="6 4"/>
  <circle cx="${Math.round(width * 0.88)}" cy="${Math.round(height - ROADMAP_GEOMETRY_SPEC.petBottomOffset * scaleY)}" r="${Math.round(24 * scaleY)}" fill="rgba(245,158,11,0.45)" stroke="#B45309" stroke-width="2"/>
</svg>`;
}

// ---------------------------------------------------------------------------
// Tool 1: get_roadmap_geometry
// ---------------------------------------------------------------------------
export function getRoadmapGeometry(input: { courseId?: string; chapterId?: string } = {}) {
  return {
    ...ROADMAP_GEOMETRY_SPEC,
    courseId: input.courseId ?? null,
    chapterId: input.chapterId ?? null,
    rules: {
      viewBox: `0 0 ${ROADMAP_GEOMETRY_SPEC.canonicalWidth} ${ROADMAP_GEOMETRY_SPEC.canonicalHeight}`,
      seamlessHorizontalTiling: true,
      noBakedUiOrText: true,
      dualPaletteRequired: true,
      maxAmbientTintOpacity: ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity,
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 2: validate_svg
// ---------------------------------------------------------------------------
export function validateSvgTool(input: { svg: string }): SvgValidationResult {
  return validateAndSanitizeSvg(input.svg);
}

// ---------------------------------------------------------------------------
// Tool 3: render_preview
// ---------------------------------------------------------------------------
export async function renderPreviewTool(input: RenderPreviewInput): Promise<RenderPreviewResult> {
  const activeRaw = input.isDark && input.darkSvg ? input.darkSvg : input.svg;
  const validation = validateAndSanitizeSvg(activeRaw);
  if (!validation.valid) {
    throw new Error(`Cannot render invalid SVG: ${validation.errors.join(' | ')}`);
  }

  const previewWidth = 830;
  const previewHeight = Math.round(
    previewWidth / ROADMAP_GEOMETRY_SPEC.biomeAspectRatio
  ); // ~474

  const basePng = rasterizeSvgToPng(validation.sanitizedSvg, previewWidth);
  let baseSharp = sharp(basePng).resize(previewWidth, previewHeight, { fit: 'fill' });

  const clampedTint = clampTintOpacity(input.tintOpacity);
  if (clampedTint > 0 && input.tintColor) {
    const { r, g, b } = parseHexColor(input.tintColor);
    const tintOverlay = await sharp({
      create: {
        width: previewWidth,
        height: previewHeight,
        channels: 4,
        background: { r, g, b, alpha: clampedTint },
      },
    })
      .png()
      .toBuffer();

    baseSharp = sharp(
      await baseSharp
        .composite([{ input: tintOverlay, blend: 'over' }])
        .png()
        .toBuffer()
    );
  }

  const singlePngBuffer = await baseSharp.png().toBuffer();
  const webpBuffer = await sharp(singlePngBuffer).webp({ quality: 82 }).toBuffer();

  const result: RenderPreviewResult = {
    webpBase64: `data:image/webp;base64,${webpBuffer.toString('base64')}`,
    width: previewWidth,
    height: previewHeight,
  };

  if (input.mode === 'tiled' || input.mode === 'overlay') {
    // 2x horizontal seam strip
    const seamStripWidth = previewWidth * 2;
    const seamStripWebp = await sharp({
      create: {
        width: seamStripWidth,
        height: previewHeight,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    })
      .composite([
        { input: singlePngBuffer, left: 0, top: 0 },
        { input: singlePngBuffer, left: previewWidth, top: 0 },
      ])
      .webp({ quality: 78 })
      .toBuffer();

    result.seamStripBase64 = `data:image/webp;base64,${seamStripWebp.toString('base64')}`;
  }

  if (input.mode === 'overlay') {
    const overlaySvg = buildGeometryOverlaySvg(previewWidth, previewHeight);
    const overlayPng = rasterizeSvgToPng(overlaySvg, previewWidth);
    const overlayWebp = await sharp(singlePngBuffer)
      .composite([{ input: overlayPng, left: 0, top: 0, blend: 'over' }])
      .webp({ quality: 80 })
      .toBuffer();

    result.overlayBase64 = `data:image/webp;base64,${overlayWebp.toString('base64')}`;
  }

  return result;
}

// ---------------------------------------------------------------------------
// Tool 4: test_seamless_edges
// ---------------------------------------------------------------------------
export async function testSeamlessEdgesTool(input: { svg: string }): Promise<SeamlessEdgeTestResult> {
  const validation = validateAndSanitizeSvg(input.svg);
  if (!validation.valid) {
    return {
      pass: false,
      meanDelta: 255,
      maxDelta: 255,
      worstYSegments: [
        { yStart: 0, yEnd: ROADMAP_GEOMETRY_SPEC.canonicalHeight, delta: 255 },
      ],
    };
  }

  const W = ROADMAP_GEOMETRY_SPEC.canonicalWidth;
  const { data, width, height, channels } = await rasterizeSvgToRaw(validation.sanitizedSvg, W);

  // Compare left columns (x: 0..4) against right columns (x: W-5..W-1)
  const stripWidth = Math.min(5, Math.floor(width / 2));
  const rowDeltas: number[] = new Array(height).fill(0);
  let totalSqErr = 0;
  let totalSamples = 0;
  let maxDelta = 0;

  for (let y = 0; y < height; y++) {
    let rowErrSum = 0;
    let rowCount = 0;
    for (let dx = 0; dx < stripWidth; dx++) {
      // Compare mirrored-edge adjacency: x = dx vs x = width - 1 - dx
      const leftIdx = (y * width + dx) * channels;
      const rightIdx = (y * width + (width - 1 - dx)) * channels;

      const dr = data[leftIdx] - data[rightIdx];
      const dg = data[leftIdx + 1] - data[rightIdx + 1];
      const db = data[leftIdx + 2] - data[rightIdx + 2];
      const da = data[leftIdx + 3] - data[rightIdx + 3];

      const pixelDelta = Math.sqrt((dr * dr + dg * dg + db * db + da * da) / 4);
      // Weight the immediate boundary (dx === 0) highest
      const weight = dx === 0 ? 1.5 : 1 / (dx + 1);
      totalSqErr += pixelDelta * pixelDelta * weight;
      totalSamples += weight;
      rowErrSum += pixelDelta * weight;
      rowCount += weight;

      if (dx === 0 && pixelDelta > maxDelta) {
        maxDelta = pixelDelta;
      }
    }
    rowDeltas[y] = rowCount > 0 ? rowErrSum / rowCount : 0;
  }

  const meanDelta = totalSamples > 0 ? Math.sqrt(totalSqErr / totalSamples) : 0;

  // Group rows into 8 vertical bands to report worst Y segments
  const segmentCount = 8;
  const segHeight = Math.ceil(height / segmentCount);
  const segments: SeamlessEdgeSegment[] = [];
  for (let s = 0; s < segmentCount; s++) {
    const yStart = s * segHeight;
    const yEnd = Math.min(height - 1, (s + 1) * segHeight - 1);
    let sum = 0;
    let count = 0;
    for (let y = yStart; y <= yEnd; y++) {
      sum += rowDeltas[y];
      count++;
    }
    const delta = count > 0 ? sum / count : 0;
    segments.push({
      yStart,
      yEnd,
      delta: Number(delta.toFixed(2)),
    });
  }

  segments.sort((a, b) => b.delta - a.delta);
  const worstYSegments = segments.slice(0, 3);

  const roundedMean = Number(meanDelta.toFixed(2));
  const roundedMax = Number(maxDelta.toFixed(2));
  const pass = roundedMean <= 12 && roundedMax <= 65;

  return {
    pass,
    meanDelta: roundedMean,
    maxDelta: roundedMax,
    worstYSegments,
  };
}

// ---------------------------------------------------------------------------
// Tool 5: test_corridor_readability
// ---------------------------------------------------------------------------
function measureBandStats(
  raster: RawRaster,
  yMinNorm: number,
  yMaxNorm: number
): { meanLum: number; stdLum: number; edgeDensity: number } {
  const { data, width, height, channels } = raster;
  const yStart = Math.max(0, Math.floor(yMinNorm * height));
  const yEnd = Math.min(height - 1, Math.ceil(yMaxNorm * height));

  let sumLum = 0;
  let sumLumSq = 0;
  let count = 0;
  let edgeSum = 0;
  let edgeCount = 0;

  for (let y = yStart; y <= yEnd; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const lum = luminance(data[idx], data[idx + 1], data[idx + 2]);
      sumLum += lum;
      sumLumSq += lum * lum;
      count++;

      if (x < width - 1 && y < yEnd) {
        const rightIdx = (y * width + (x + 1)) * channels;
        const downIdx = ((y + 1) * width + x) * channels;
        const lumR = luminance(data[rightIdx], data[rightIdx + 1], data[rightIdx + 2]);
        const lumD = luminance(data[downIdx], data[downIdx + 1], data[downIdx + 2]);
        edgeSum += Math.abs(lumR - lum) + Math.abs(lumD - lum);
        edgeCount++;
      }
    }
  }

  const meanLum = count > 0 ? sumLum / count : 0;
  const variance = count > 0 ? Math.max(0, sumLumSq / count - meanLum * meanLum) : 0;
  const stdLum = Math.sqrt(variance);
  const edgeDensity = edgeCount > 0 ? edgeSum / edgeCount : 0;

  return { meanLum, stdLum, edgeDensity };
}

function clutterScoreFromBand(stdLum: number, edgeDensity: number): number {
  // Combine edge frequency + luminance variance into a 0..100 score (lower is calmer)
  const raw = edgeDensity * 2.8 + stdLum * 0.65;
  return Number(Math.min(100, Math.max(0, raw)).toFixed(1));
}

export async function testCorridorReadabilityTool(input: {
  svg: string;
  isDark?: boolean;
}): Promise<CorridorReadabilityResult> {
  const validation = validateAndSanitizeSvg(input.svg);
  if (!validation.valid) {
    return {
      pass: false,
      corridorClutterScore: 100,
      hudClutterScore: 100,
      avgLuminance: 0,
      recommendations: ['Fix SVG validation errors before testing readability.'],
    };
  }

  const H = ROADMAP_GEOMETRY_SPEC.canonicalHeight;
  const raster = await rasterizeSvgToRaw(validation.sanitizedSvg, 830);
  const { corridor, hud } = ROADMAP_GEOMETRY_SPEC.safeZones;

  const corridorStats = measureBandStats(raster, corridor.yMin / H, corridor.yMax / H);
  const hudStats = measureBandStats(raster, hud.yMin / H, hud.yMax / H);

  const corridorClutterScore = clutterScoreFromBand(corridorStats.stdLum, corridorStats.edgeDensity);
  const hudClutterScore = clutterScoreFromBand(hudStats.stdLum, hudStats.edgeDensity);
  const avgLuminance = Number(corridorStats.meanLum.toFixed(1));

  const recommendations: string[] = [];
  if (corridorClutterScore > 42) {
    recommendations.push(
      `Stepping-stone corridor (y: ${corridor.yMin}-${corridor.yMax}) is too busy (score ${corridorClutterScore}). Flatten shapes and soften contrast around y ≈ 398.`
    );
  }
  if (hudClutterScore > 38) {
    recommendations.push(
      `Top HUD zone (y: ${hud.yMin}-${hud.yMax}) has excessive visual clutter (score ${hudClutterScore}). Use calmer sky or soft gradients.`
    );
  }
  if (input.isDark && avgLuminance > 140) {
    recommendations.push(
      `Dark palette corridor is too bright (avg luminance ${avgLuminance}). Lower mid-band brightness for dark mode legibility.`
    );
  } else if (!input.isDark && avgLuminance < 75) {
    recommendations.push(
      `Light palette corridor is quite dark (avg luminance ${avgLuminance}). Brighten the corridor so stepping stones pop clearly.`
    );
  }

  const pass = corridorClutterScore <= 42 && hudClutterScore <= 38;

  return {
    pass,
    corridorClutterScore,
    hudClutterScore,
    avgLuminance,
    recommendations,
  };
}

// ---------------------------------------------------------------------------
// Tool 6: test_dark_and_tint
// ---------------------------------------------------------------------------
export async function testDarkAndTintTool(input: {
  svg: string;
  darkSvg?: string;
  tintColor?: string;
  tintOpacity?: number;
}): Promise<DarkAndTintTestResult> {
  const contrastNotes: string[] = [];
  const clampedTint = clampTintOpacity(
    input.tintOpacity ?? ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity
  );
  const { r, g, b } = parseHexColor(input.tintColor);

  const checkVariant = async (svg: string, label: 'light' | 'dark'): Promise<boolean> => {
    const val = validateAndSanitizeSvg(svg);
    if (!val.valid) {
      contrastNotes.push(`${label} SVG failed validation: ${val.errors[0]}`);
      return false;
    }

    const basePng = rasterizeSvgToPng(val.sanitizedSvg, 415);
    const meta = await sharp(basePng).metadata();
    const w = meta.width || 415;
    const h = meta.height || 237;

    const tintPng = await sharp({
      create: { width: w, height: h, channels: 4, background: { r, g, b, alpha: clampedTint } },
    })
      .png()
      .toBuffer();

    const { data, info } = await sharp(basePng)
      .composite([{ input: tintPng, blend: 'over' }])
      .raw()
      .toBuffer({ resolveWithObject: true });

    let sum = 0;
    let min = 255;
    let max = 0;
    const count = info.width * info.height;
    for (let i = 0; i < data.length; i += info.channels) {
      const l = luminance(data[i], data[i + 1], data[i + 2]);
      sum += l;
      if (l < min) min = l;
      if (l > max) max = l;
    }
    const mean = count > 0 ? sum / count : 0;

    if (label === 'light' && mean < 60) {
      contrastNotes.push(
        `Light tile under tint (${clampedTint}) is overly dark (mean luminance ${mean.toFixed(1)}).`
      );
      return false;
    }
    if (label === 'dark' && mean > 165) {
      contrastNotes.push(
        `Dark tile under tint (${clampedTint}) is overly bright (mean luminance ${mean.toFixed(1)}).`
      );
      return false;
    }
    if (max - min < 8) {
      contrastNotes.push(
        `${label} tile appears nearly flat after tinting (dynamic range ${(max - min).toFixed(1)}).`
      );
    } else {
      contrastNotes.push(
        `${label} tile OK under tint ${clampedTint.toFixed(2)} (mean luminance ${mean.toFixed(1)}, range ${(max - min).toFixed(1)}).`
      );
    }
    return true;
  };

  const lightOk = await checkVariant(input.svg, 'light');
  let darkOk = true;
  if (input.darkSvg && input.darkSvg.trim()) {
    darkOk = await checkVariant(input.darkSvg, 'dark');
  } else {
    contrastNotes.push('No separate darkSvg provided; dark mode palette check skipped.');
  }

  return {
    pass: lightOk && darkOk,
    contrastNotes,
  };
}

// ---------------------------------------------------------------------------
// Tool 7: save_biome_artifact
// ---------------------------------------------------------------------------
function getS3Config() {
  const endpoint = process.env.S3_ENDPOINT || undefined;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID || '';
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || '';
  const bucket = process.env.S3_BUCKET_NAME || process.env.S3_BUCKET || '';
  const region = process.env.S3_REGION || 'us-east-1';
  const publicUrlBase = (
    process.env.S3_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_S3_PUBLIC_URL ||
    ''
  ).replace(/\/+$/, '');

  const configured = Boolean(accessKeyId && secretAccessKey && bucket);
  return { configured, endpoint, accessKeyId, secretAccessKey, bucket, region, publicUrlBase };
}

function buildPublicS3Url(
  cfg: ReturnType<typeof getS3Config>,
  key: string
): string {
  if (cfg.publicUrlBase) {
    return `${cfg.publicUrlBase}/${key}`;
  }
  if (cfg.endpoint) {
    const cleanEndpoint = cfg.endpoint.replace(/\/+$/, '');
    return `${cleanEndpoint}/${cfg.bucket}/${key}`;
  }
  return `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com/${key}`;
}

export async function saveBiomeArtifactTool(
  input: SaveBiomeArtifactInput
): Promise<SaveBiomeArtifactResult> {
  const lightCheck = validateAndSanitizeSvg(input.svg);
  if (!lightCheck.valid) {
    throw new Error(
      `Cannot save invalid light SVG: ${lightCheck.errors.join(' | ')}`
    );
  }

  let darkSanitized: string | null = null;
  if (input.darkSvg && input.darkSvg.trim()) {
    const darkCheck = validateAndSanitizeSvg(input.darkSvg);
    if (!darkCheck.valid) {
      throw new Error(
        `Cannot save invalid dark SVG: ${darkCheck.errors.join(' | ')}`
      );
    }
    darkSanitized = darkCheck.sanitizedSvg;
  }

  const s3Cfg = getS3Config();
  if (!s3Cfg.configured) {
    throw new Error(
      'S3 storage is not configured in server/ai-service (required env: S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET_NAME).'
    );
  }

  const W = ROADMAP_GEOMETRY_SPEC.canonicalWidth;
  const H = ROADMAP_GEOMETRY_SPEC.canonicalHeight;

  const lightSvgBuf = Buffer.from(lightCheck.sanitizedSvg, 'utf8');
  const lightWebpBuf = await sharp(rasterizeSvgToPng(lightCheck.sanitizedSvg, W))
    .resize(W, H, { fit: 'fill' })
    .webp({ quality: 86 })
    .toBuffer();

  let darkSvgBuf: Buffer | null = null;
  let darkWebpBuf: Buffer | null = null;
  if (darkSanitized) {
    darkSvgBuf = Buffer.from(darkSanitized, 'utf8');
    darkWebpBuf = await sharp(rasterizeSvgToPng(darkSanitized, W))
      .resize(W, H, { fit: 'fill' })
      .webp({ quality: 86 })
      .toBuffer();
  }

  const hash = crypto
    .createHash('sha256')
    .update(lightSvgBuf)
    .update(darkSvgBuf ?? Buffer.alloc(0))
    .digest('hex');
  const shortHash = hash.slice(0, 12);

  const safeUser = sanitizeKeySegment(input.metadata.userId);
  const safeCourse = sanitizeKeySegment(input.metadata.courseId);
  const scopePrefix = input.metadata.chapterId
    ? `ch-${sanitizeKeySegment(input.metadata.chapterId)}-`
    : 'default-';
  const basePath = `${safeUser}/roadmaps/${safeCourse}/biomes/${scopePrefix}${shortHash}`;

  const client = new S3Client({
    region: s3Cfg.region,
    endpoint: s3Cfg.endpoint,
    forcePathStyle: Boolean(s3Cfg.endpoint),
    credentials: {
      accessKeyId: s3Cfg.accessKeyId,
      secretAccessKey: s3Cfg.secretAccessKey,
    },
  });

  const lightSvgKey = `${basePath}-light.svg`;
  const lightWebpKey = `${basePath}-light.webp`;

  await Promise.all([
    client.send(
      new PutObjectCommand({
        Bucket: s3Cfg.bucket,
        Key: lightSvgKey,
        Body: lightSvgBuf,
        ContentType: 'image/svg+xml; charset=utf-8',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    ),
    client.send(
      new PutObjectCommand({
        Bucket: s3Cfg.bucket,
        Key: lightWebpKey,
        Body: lightWebpBuf,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    ),
  ]);

  let darkSvgUrl: string | null = null;
  let darkRasterUrl: string | null = null;

  if (darkSvgBuf && darkWebpBuf) {
    const darkSvgKey = `${basePath}-dark.svg`;
    const darkWebpKey = `${basePath}-dark.webp`;

    await Promise.all([
      client.send(
        new PutObjectCommand({
          Bucket: s3Cfg.bucket,
          Key: darkSvgKey,
          Body: darkSvgBuf,
          ContentType: 'image/svg+xml; charset=utf-8',
          CacheControl: 'public, max-age=31536000, immutable',
        })
      ),
      client.send(
        new PutObjectCommand({
          Bucket: s3Cfg.bucket,
          Key: darkWebpKey,
          Body: darkWebpBuf,
          ContentType: 'image/webp',
          CacheControl: 'public, max-age=31536000, immutable',
        })
      ),
    ]);

    darkSvgUrl = buildPublicS3Url(s3Cfg, darkSvgKey);
    darkRasterUrl = buildPublicS3Url(s3Cfg, darkWebpKey);
  }

  const svgUrl = buildPublicS3Url(s3Cfg, lightSvgKey);
  const rasterUrl = buildPublicS3Url(s3Cfg, lightWebpKey);

  return {
    svgUrl,
    rasterUrl,
    darkSvgUrl,
    darkRasterUrl,
    previewUrl: rasterUrl,
    hash,
    bytes: {
      svg: lightSvgBuf.length,
      webp: lightWebpBuf.length,
      darkSvg: darkSvgBuf?.length ?? 0,
      darkWebp: darkWebpBuf?.length ?? 0,
    },
  };
}
