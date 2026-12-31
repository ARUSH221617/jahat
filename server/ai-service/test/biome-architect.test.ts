import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROADMAP_GEOMETRY_SPEC,
  buildBiomeSystemPrompt,
  buildEditSystemPrompt,
} from '../src/agents/biome-architect/geometry.js';
import {
  SVG_MAX_BYTES,
  SVG_WARN_BYTES,
  validateAndSanitizeSvg,
} from '../src/agents/biome-architect/sanitizer.js';
import { computeBiomeScore, parseAgentSvgJson } from '../src/agents/biome-architect/runner.js';

const VALID_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" width="1659" height="948">
  <rect x="0" y="0" width="1659" height="948" fill="#E8F4F8"/>
  <path d="M 0 600 Q 829 560 1659 600 L 1659 948 L 0 948 Z" fill="#C4E1D2"/>
</svg>`;

describe('Biome Architect Geometry, Sanitizer & Runner', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('geometry contract and prompt builders enforce 1659x948 dimensions and max tint opacity', () => {
    assert.equal(ROADMAP_GEOMETRY_SPEC.canonicalWidth, 1659);
    assert.equal(ROADMAP_GEOMETRY_SPEC.canonicalHeight, 948);
    assert.equal(ROADMAP_GEOMETRY_SPEC.maxAmbientTintOpacity, 0.14);

    const genPrompt = buildBiomeSystemPrompt({
      courseTitle: 'ریاضی دهم',
      chapterTitle: 'فصل اول',
      mood: 'calm',
      tintColor: '#2D38C8',
    });
    assert.ok(genPrompt.includes('viewBox="0 0 1659 948"'));
    assert.ok(genPrompt.includes('ریاضی دهم'));
    assert.ok(genPrompt.includes('0.14'));

    const editPrompt = buildEditSystemPrompt({ stylePreset: 'desert' });
    assert.ok(editPrompt.includes('Edit Mode Instructions'));
    assert.ok(editPrompt.includes('desert'));
  });

  it('validateAndSanitizeSvg accepts valid 1659x948 SVG and blocks XSS/XXE/external refs', () => {
    const ok = validateAndSanitizeSvg(VALID_SVG);
    assert.equal(ok.valid, true);
    assert.deepEqual(ok.errors, []);
    assert.equal(ok.stats.paths, 1);

    const xss = validateAndSanitizeSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948">` +
        `<script>alert(1)</script>` +
        `<rect width="100" height="100" onclick="evil()"/>` +
        `<a href="javascript:alert(1)"><rect width="10" height="10"/></a>` +
        `<use href="https://evil.example/a.svg#x"/>` +
        `<rect fill="url(https://evil.example/grad)"/>` +
        `<image href="data:image/png;base64,AA=="/>` +
        `</svg>`
    );
    assert.equal(xss.valid, false);
    assert.ok(xss.errors.some((e) => e.includes('<script>')));
    assert.ok(xss.errors.some((e) => e.includes('on*')));
    assert.ok(xss.errors.some((e) => e.includes('javascript:')));
    assert.ok(xss.errors.some((e) => e.includes('external href')));
    assert.ok(xss.errors.some((e) => e.includes('external url()')));
    assert.ok(xss.errors.some((e) => e.includes('<image>')));
    assert.ok(!xss.sanitizedSvg.includes('<script>'));
    assert.ok(!xss.sanitizedSvg.includes('onclick='));

    const doctype = validateAndSanitizeSvg(
      `<!DOCTYPE svg [<!ENTITY xxe "boom">]><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948"></svg>`
    );
    assert.equal(doctype.valid, false);
    assert.ok(doctype.errors.some((e) => e.includes('<!DOCTYPE>')));
    assert.ok(doctype.errors.some((e) => e.includes('<!ENTITY>')));
  });

  it('validateAndSanitizeSvg rejects wrong viewBox, unclosed XML tags, and enforces byte budgets', () => {
    const wrongVb = validateAndSanitizeSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="10" height="10"/></svg>`
    );
    assert.equal(wrongVb.valid, false);
    assert.ok(wrongVb.errors.some((e) => e.includes('viewBox')));

    const unclosed = validateAndSanitizeSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948"><g><rect width="10" height="10"/></svg>`
    );
    assert.equal(unclosed.valid, false);
    assert.ok(unclosed.errors.some((e) => e.includes('Mismatched') || e.includes('Unclosed')));

    const warnPayload = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948"><path d="M 0 0 ${'L 1 1 '.repeat(22000)}"/></svg>`;
    assert.ok(Buffer.byteLength(warnPayload, 'utf8') > SVG_WARN_BYTES);
    assert.ok(Buffer.byteLength(warnPayload, 'utf8') <= SVG_MAX_BYTES);
    const warnResult = validateAndSanitizeSvg(warnPayload);
    assert.equal(warnResult.valid, true);
    assert.ok(warnResult.warnings.some((w) => w.includes('SVG is large')));

    const maxPayload = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948"><path d="M 0 0 ${'L 1 1 '.repeat(45000)}"/></svg>`;
    assert.ok(Buffer.byteLength(maxPayload, 'utf8') > SVG_MAX_BYTES);
    const maxResult = validateAndSanitizeSvg(maxPayload);
    assert.equal(maxResult.valid, false);
    assert.ok(maxResult.errors.some((e) => e.includes('exceeds hard byte limit')));
  });

  it('parseAgentSvgJson parses fenced JSON, svg fallback, and throws when lightSvg is missing', () => {
    const fenced = parseAgentSvgJson(
      `Here is the biome:\n\`\`\`json\n${JSON.stringify({
        lightSvg: VALID_SVG,
        darkSvg: VALID_SVG.replace('#E8F4F8', '#141B2D'),
        summary: 'Calm horizon',
      })}\n\`\`\``
    );
    assert.ok(fenced.lightSvg.includes('viewBox="0 0 1659 948"'));
    assert.ok(fenced.darkSvg.includes('#141B2D'));
    assert.equal(fenced.summary, 'Calm horizon');

    const fallbackSvg = parseAgentSvgJson(JSON.stringify({ svg: VALID_SVG }));
    assert.equal(fallbackSvg.lightSvg, VALID_SVG);
    assert.equal(fallbackSvg.darkSvg, VALID_SVG);

    assert.throws(
      () => parseAgentSvgJson(JSON.stringify({ darkSvg: VALID_SVG })),
      /missing "lightSvg"/
    );
  });

  it('computeBiomeScore deterministically applies validation, seam, corridor, and tint penalties', () => {
    const perfectVal = validateAndSanitizeSvg(VALID_SVG);
    const perfectScore = computeBiomeScore({
      lightVal: perfectVal,
      darkVal: perfectVal,
      lightSeam: { pass: true, meanDelta: 0, maxDelta: 0, worstYSegments: [] },
      darkSeam: { pass: true, meanDelta: 0, maxDelta: 0, worstYSegments: [] },
      lightCorridor: { pass: true, corridorClutterScore: 5, hudClutterScore: 5, avgLuminance: 200, recommendations: [] },
      darkCorridor: { pass: true, corridorClutterScore: 5, hudClutterScore: 5, avgLuminance: 40, recommendations: [] },
      darkAndTint: { pass: true, contrastNotes: [] },
    });
    assert.equal(perfectScore, 100);

    const invalidVal = validateAndSanitizeSvg('<svg></svg>');
    const penalizedScore = computeBiomeScore({
      lightVal: invalidVal,
      darkVal: perfectVal,
      lightSeam: { pass: false, meanDelta: 20, maxDelta: 80, worstYSegments: [] },
      darkSeam: { pass: true, meanDelta: 0, maxDelta: 0, worstYSegments: [] },
      lightCorridor: { pass: false, corridorClutterScore: 62, hudClutterScore: 48, avgLuminance: 120, recommendations: [] },
      darkCorridor: { pass: true, corridorClutterScore: 10, hudClutterScore: 10, avgLuminance: 40, recommendations: [] },
      darkAndTint: { pass: false, contrastNotes: [] },
    });
    // 100 - 45 (invalid light) - 2 (1 warning on <svg></svg>) - 14 (light seam: 6 + 8) - 7 (corridor: 20*0.35) - 3 (hud: 10*0.3) - 8 (darkAndTint) = 21
    assert.equal(penalizedScore, 21);
  });
});
