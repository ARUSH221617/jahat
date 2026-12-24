import { generateText } from 'ai';
import { modelProviderManager } from '../../providers/index.js';
import {
  buildBiomeSystemPrompt,
  buildEditSystemPrompt,
  ROADMAP_GEOMETRY_SPEC,
  type BiomePromptContext,
} from './geometry.js';
import {
  getRoadmapGeometry,
  renderPreviewTool,
  testCorridorReadabilityTool,
  testDarkAndTintTool,
  testSeamlessEdgesTool,
  validateSvgTool,
  type CorridorReadabilityResult,
  type DarkAndTintTestResult,
  type RenderPreviewResult,
  type SeamlessEdgeTestResult,
} from './tools.js';
import type { SvgValidationResult } from './sanitizer.js';

export type BiomeAgentEventType =
  | 'status'
  | 'iteration'
  | 'tool_result'
  | 'preview'
  | 'done'
  | 'error';

export interface BiomeAgentEvent {
  type: BiomeAgentEventType;
  data: Record<string, unknown>;
}

export interface BiomeAgentRunOptions {
  mode: 'generate' | 'edit';
  prompt: string;
  existingSvg?: string;
  existingDarkSvg?: string;
  courseId?: string;
  chapterId?: string;
  courseTitle?: string;
  chapterTitle?: string;
  mood?: string;
  stylePreset?: string;
  tintColor?: string;
  tintOpacity?: number;
  model?: string;
  maxIterations?: number;
  timeoutMs?: number;
  onEvent: (event: BiomeAgentEvent) => void;
}

export interface BiomeEvaluationReport {
  valid: boolean;
  score: number;
  errors: string[];
  warnings: string[];
  stats: SvgValidationResult['stats'];
  seam: SeamlessEdgeTestResult;
  corridor: CorridorReadabilityResult;
  darkAndTint: DarkAndTintTestResult;
  darkValidation?: {
    valid: boolean;
    errors: string[];
    warnings: string[];
    stats: SvgValidationResult['stats'];
  };
  darkSeam?: SeamlessEdgeTestResult;
  darkCorridor?: CorridorReadabilityResult;
}

export interface BiomeAgentResult {
  svg: string;
  darkSvg: string;
  summary: string;
  score: number;
  iterations: number;
  report: BiomeEvaluationReport;
  previews: {
    light: RenderPreviewResult | null;
    dark: RenderPreviewResult | null;
  };
}

interface ParsedAgentOutput {
  lightSvg: string;
  darkSvg: string;
  summary: string;
}

/**
 * Extract JSON payload { lightSvg, darkSvg, summary } from model text,
 * tolerating markdown code fences or extra leading/trailing prose.
 */
export function parseAgentSvgJson(rawText: string): ParsedAgentOutput {
  let cleaned = rawText.trim();

  // Strip ```json ... ``` fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Locate outermost JSON object
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model response did not contain a valid JSON object.');
  }

  const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
  const parsed = JSON.parse(jsonSlice) as Record<string, unknown>;

  const lightSvg =
    typeof parsed.lightSvg === 'string'
      ? parsed.lightSvg
      : typeof parsed.svg === 'string'
        ? parsed.svg
        : '';
  const darkSvg =
    typeof parsed.darkSvg === 'string' ? parsed.darkSvg : lightSvg;
  const summary =
    typeof parsed.summary === 'string'
      ? parsed.summary
      : 'Generated seamless roadmap biome SVGs.';

  if (!lightSvg.trim()) {
    throw new Error('Model response JSON is missing "lightSvg".');
  }

  return { lightSvg, darkSvg, summary };
}

/**
 * Compute a deterministic 0..100 quality score from validation & visual tests.
 */
export function computeBiomeScore(report: {
  lightVal: SvgValidationResult;
  darkVal: SvgValidationResult;
  lightSeam: SeamlessEdgeTestResult;
  darkSeam: SeamlessEdgeTestResult;
  lightCorridor: CorridorReadabilityResult;
  darkCorridor: CorridorReadabilityResult;
  darkAndTint: DarkAndTintTestResult;
}): number {
  let score = 100;

  if (!report.lightVal.valid) score -= 45;
  if (!report.darkVal.valid) score -= 25;
  score -= Math.min(10, report.lightVal.warnings.length * 2);
  score -= Math.min(6, report.darkVal.warnings.length * 2);

  if (!report.lightSeam.pass) {
    score -= Math.min(20, 6 + report.lightSeam.meanDelta * 0.4);
  }
  if (!report.darkSeam.pass) {
    score -= Math.min(12, 4 + report.darkSeam.meanDelta * 0.25);
  }

  if (!report.lightCorridor.pass) {
    score -= Math.min(15, Math.max(0, report.lightCorridor.corridorClutterScore - 42) * 0.35);
    score -= Math.min(10, Math.max(0, report.lightCorridor.hudClutterScore - 38) * 0.3);
  }
  if (!report.darkCorridor.pass) {
    score -= Math.min(8, Math.max(0, report.darkCorridor.corridorClutterScore - 42) * 0.2);
  }

  if (!report.darkAndTint.pass) score -= 8;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function formatDiagnosticsFeedback(report: BiomeEvaluationReport): string {
  const lines: string[] = [
    `Previous candidate scored ${report.score}/100. Fix ALL issues below while keeping seamless horizontal tiling:`,
  ];

  if (!report.valid) {
    lines.push(`- LIGHT SVG VALIDATION ERRORS: ${report.errors.join(' | ')}`);
  }
  if (report.darkValidation && !report.darkValidation.valid) {
    lines.push(`- DARK SVG VALIDATION ERRORS: ${report.darkValidation.errors.join(' | ')}`);
  }
  if (!report.seam.pass) {
    const worst = report.seam.worstYSegments
      .map((s) => `y=${s.yStart}-${s.yEnd} (delta ${s.delta})`)
      .join(', ');
    lines.push(
      `- LIGHT SEAM FAILED: meanDelta=${report.seam.meanDelta} (<=12), maxDelta=${report.seam.maxDelta} (<=65). Worst segments: ${worst}. Make x=0 match x=1659 identically in Y height, slope, and color.`
    );
  }
  if (report.darkSeam && !report.darkSeam.pass) {
    lines.push(
      `- DARK SEAM FAILED: meanDelta=${report.darkSeam.meanDelta}, maxDelta=${report.darkSeam.maxDelta}.`
    );
  }
  if (!report.corridor.pass) {
    lines.push(
      `- LIGHT CORRIDOR READABILITY FAILED: corridorClutter=${report.corridor.corridorClutterScore} (<=42), hudClutter=${report.corridor.hudClutterScore} (<=38). ${report.corridor.recommendations.join(' ')}`
    );
  }
  if (report.darkCorridor && !report.darkCorridor.pass) {
    lines.push(
      `- DARK CORRIDOR READABILITY FAILED: corridorClutter=${report.darkCorridor.corridorClutterScore}, hudClutter=${report.darkCorridor.hudClutterScore}. ${report.darkCorridor.recommendations.join(' ')}`
    );
  }
  if (!report.darkAndTint.pass) {
    lines.push(`- DARK & TINT CHECK NOTES: ${report.darkAndTint.contrastNotes.join(' ')}`);
  }
  if (report.warnings.length > 0) {
    lines.push(`- WARNINGS: ${report.warnings.join(' | ')}`);
  }

  return lines.join('\n');
}

export async function runBiomeArchitectAgent(
  options: BiomeAgentRunOptions
): Promise<BiomeAgentResult> {
  const maxIterations = Math.min(
    Math.max(options.maxIterations ?? Number(process.env.BIOME_AGENT_MAX_ITERATIONS || 5), 1),
    5
  );
  const timeoutMs = options.timeoutMs ?? Number(process.env.BIOME_AGENT_TIMEOUT_MS || 90_000);
  const deadline = Date.now() + timeoutMs;

  const emit = (type: BiomeAgentEventType, data: Record<string, unknown>) => {
    options.onEvent({ type, data });
  };

  emit('status', {
    stage: 'init',
    message:
      options.mode === 'edit'
        ? 'Preparing SVG refinement context and geometry contract...'
        : 'Loading roadmap geometry contract and starting AI SVG Biome Architect...',
  });

  const geometry = getRoadmapGeometry({
    courseId: options.courseId,
    chapterId: options.chapterId,
  });
  emit('tool_result', {
    tool: 'get_roadmap_geometry',
    iteration: 0,
    pass: true,
    result: geometry,
  });

  const promptContext: BiomePromptContext = {
    courseTitle: options.courseTitle,
    chapterTitle: options.chapterTitle,
    mood: options.mood,
    stylePreset: options.stylePreset,
    tintColor: options.tintColor,
  };

  const systemPrompt =
    options.mode === 'edit'
      ? buildEditSystemPrompt(promptContext)
      : buildBiomeSystemPrompt(promptContext);

  const tintColor = options.tintColor || '#2D38C8';
  const tintOpacity = Math.min(
    Math.max(options.tintOpacity ?? ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity, 0),
    ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity
  );

  const conversation: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  if (options.mode === 'edit' && options.existingSvg) {
    conversation.push({
      role: 'user',
      content: `Modify BOTH the existing lightSvg and darkSvg according to this instruction:\n"${options.prompt}"\n\nExisting lightSvg:\n${options.existingSvg}\n\nExisting darkSvg:\n${options.existingDarkSvg || options.existingSvg}`,
    });
  } else {
    conversation.push({
      role: 'user',
      content: `Create a seamless ${ROADMAP_GEOMETRY_SPEC.canonicalWidth}×${ROADMAP_GEOMETRY_SPEC.canonicalHeight} dual-palette (lightSvg + darkSvg) roadmap biome background for:\n"${options.prompt}"`,
    });
  }

  let bestCandidate: BiomeAgentResult | null = null;
  let lastError: string | null = null;

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    if (Date.now() >= deadline) {
      emit('status', {
        stage: 'timeout',
        message: `Time budget (${Math.round(timeoutMs / 1000)}s) reached after ${iteration - 1} iteration(s).`,
      });
      break;
    }

    emit('iteration', {
      iteration,
      maxIterations,
      message:
        iteration === 1
          ? 'Generating initial light & dark SVG biomes...'
          : `Refining SVGs based on test diagnostics (iteration ${iteration}/${maxIterations})...`,
    });

    let rawText: string;
    try {
      const { result } = await modelProviderManager.executeWithFallback(async (model) => {
        return generateText({
          model,
          system: systemPrompt,
          messages: conversation,
          temperature: iteration === 1 ? 0.65 : 0.35,
          maxOutputTokens: 16384,
        });
      }, options.model);
      rawText = result.text;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
      emit('status', {
        stage: 'provider_error',
        iteration,
        message: `AI provider error on iteration ${iteration}: ${msg}`,
      });
      break;
    }

    let parsed: ParsedAgentOutput;
    try {
      parsed = parseAgentSvgJson(rawText);
      conversation.push({ role: 'assistant', content: rawText });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
      emit('status', {
        stage: 'retry',
        iteration,
        message: `Parse issue on iteration ${iteration}: ${msg}`,
      });
      conversation.push({
        role: 'user',
        content: `Your previous response could not be parsed (${msg}). Respond ONLY with a valid JSON object containing "lightSvg", "darkSvg", and "summary".`,
      });
      continue;
    }

    // 1. Validate & sanitize both variants
    const lightVal = validateSvgTool({ svg: parsed.lightSvg });
    const darkVal = validateSvgTool({ svg: parsed.darkSvg });

    emit('tool_result', {
      tool: 'validate_svg',
      iteration,
      pass: lightVal.valid && darkVal.valid,
      result: {
        light: {
          valid: lightVal.valid,
          errors: lightVal.errors,
          warnings: lightVal.warnings,
          stats: lightVal.stats,
        },
        dark: {
          valid: darkVal.valid,
          errors: darkVal.errors,
          warnings: darkVal.warnings,
          stats: darkVal.stats,
        },
      },
    });

    // 2. Seamless edges test
    const lightSeam = lightVal.valid
      ? await testSeamlessEdgesTool({ svg: lightVal.sanitizedSvg })
      : { pass: false, meanDelta: 255, maxDelta: 255, worstYSegments: [] };
    const darkSeam = darkVal.valid
      ? await testSeamlessEdgesTool({ svg: darkVal.sanitizedSvg })
      : { pass: false, meanDelta: 255, maxDelta: 255, worstYSegments: [] };

    emit('tool_result', {
      tool: 'test_seamless_edges',
      iteration,
      pass: lightSeam.pass && darkSeam.pass,
      result: { light: lightSeam, dark: darkSeam },
    });

    // 3. Corridor readability test
    const lightCorridor = lightVal.valid
      ? await testCorridorReadabilityTool({ svg: lightVal.sanitizedSvg, isDark: false })
      : {
          pass: false,
          corridorClutterScore: 100,
          hudClutterScore: 100,
          avgLuminance: 0,
          recommendations: ['Light SVG invalid.'],
        };
    const darkCorridor = darkVal.valid
      ? await testCorridorReadabilityTool({ svg: darkVal.sanitizedSvg, isDark: true })
      : {
          pass: false,
          corridorClutterScore: 100,
          hudClutterScore: 100,
          avgLuminance: 0,
          recommendations: ['Dark SVG invalid.'],
        };

    emit('tool_result', {
      tool: 'test_corridor_readability',
      iteration,
      pass: lightCorridor.pass && darkCorridor.pass,
      result: { light: lightCorridor, dark: darkCorridor },
    });

    // 4. Dark & tint test
    const darkAndTint =
      lightVal.valid
        ? await testDarkAndTintTool({
            svg: lightVal.sanitizedSvg,
            darkSvg: darkVal.valid ? darkVal.sanitizedSvg : undefined,
            tintColor,
            tintOpacity,
          })
        : { pass: false, contrastNotes: ['Light SVG invalid.'] };

    emit('tool_result', {
      tool: 'test_dark_and_tint',
      iteration,
      pass: darkAndTint.pass,
      result: darkAndTint,
    });

    const score = computeBiomeScore({
      lightVal,
      darkVal,
      lightSeam,
      darkSeam,
      lightCorridor,
      darkCorridor,
      darkAndTint,
    });

    const report: BiomeEvaluationReport = {
      valid: lightVal.valid && darkVal.valid,
      score,
      errors: lightVal.errors,
      warnings: lightVal.warnings,
      stats: lightVal.stats,
      seam: lightSeam,
      corridor: lightCorridor,
      darkAndTint,
      darkValidation: {
        valid: darkVal.valid,
        errors: darkVal.errors,
        warnings: darkVal.warnings,
        stats: darkVal.stats,
      },
      darkSeam,
      darkCorridor,
    };

    // 5. Render preview buffers for UI
    let lightPreview: RenderPreviewResult | null = null;
    let darkPreview: RenderPreviewResult | null = null;

    if (lightVal.valid) {
      try {
        lightPreview = await renderPreviewTool({
          svg: lightVal.sanitizedSvg,
          mode: 'overlay',
          tintColor,
          tintOpacity,
          isDark: false,
        });
      } catch {
        // Keep null if rasterization unexpectedly fails
      }
    }

    if (darkVal.valid) {
      try {
        darkPreview = await renderPreviewTool({
          svg: darkVal.sanitizedSvg,
          mode: 'overlay',
          tintColor,
          tintOpacity,
          isDark: true,
        });
      } catch {
        // Keep null
      }
    }

    if (lightPreview || darkPreview) {
      emit('preview', {
        iteration,
        score,
        light: lightPreview,
        dark: darkPreview,
        report,
      });
    }

    const candidate: BiomeAgentResult = {
      svg: lightVal.sanitizedSvg,
      darkSvg: darkVal.sanitizedSvg,
      summary: parsed.summary,
      score,
      iterations: iteration,
      report,
      previews: {
        light: lightPreview,
        dark: darkPreview,
      },
    };

    if (!bestCandidate || candidate.score >= bestCandidate.score) {
      bestCandidate = candidate;
    }

    const allCriticalPass =
      lightVal.valid &&
      darkVal.valid &&
      lightSeam.pass &&
      darkSeam.pass &&
      lightCorridor.pass &&
      darkCorridor.pass &&
      darkAndTint.pass;

    if (allCriticalPass) {
      emit('status', {
        stage: 'verified',
        iteration,
        message: `All geometry, security, seam, corridor, and dark/tint checks passed (score ${score}/100)!`,
      });
      break;
    }

    if (iteration < maxIterations) {
      conversation.push({
        role: 'user',
        content: formatDiagnosticsFeedback(report),
      });
    }
  }

  if (!bestCandidate) {
    throw new Error(
      `AI SVG Biome Architect failed to produce a candidate. Last error: ${lastError || 'Unknown error'}`
    );
  }

  emit('done', {
    svg: bestCandidate.svg,
    darkSvg: bestCandidate.darkSvg,
    summary: bestCandidate.summary,
    score: bestCandidate.score,
    iterations: bestCandidate.iterations,
    report: bestCandidate.report,
    previews: bestCandidate.previews,
  });

  return bestCandidate;
}
