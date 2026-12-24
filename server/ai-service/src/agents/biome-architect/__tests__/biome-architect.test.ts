import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAndSanitizeSvg,
  SVG_MAX_BYTES,
  SVG_WARN_BYTES,
} from '../sanitizer.js';
import {
  getRoadmapGeometry,
  renderPreviewTool,
  testCorridorReadabilityTool,
  testDarkAndTintTool,
  testSeamlessEdgesTool,
} from '../tools.js';
import { parseAgentSvgJson } from '../runner.js';
import { ModelProviderManager } from '../../../providers/index.js';

const VALID_CALM_SEAMLESS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" width="1659" height="948">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D9ECFF"/>
      <stop offset="45%" stop-color="#EEF5FC"/>
      <stop offset="100%" stop-color="#CBE3D6"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="1659" height="948" fill="url(#sky)"/>
  <path d="M 0 680 C 415 620, 1244 740, 1659 680 L 1659 948 L 0 948 Z" fill="#8CC4A8"/>
</svg>`;

const VALID_DARK_SEAMLESS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" width="1659" height="948">
  <defs>
    <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="50%" stop-color="#1E293B"/>
      <stop offset="100%" stop-color="#132A2E"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="1659" height="948" fill="url(#night)"/>
  <path d="M 0 680 C 415 620, 1244 740, 1659 680 L 1659 948 L 0 948 Z" fill="#1E3A3A"/>
</svg>`;

const ASYMMETRIC_SEAM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" width="1659" height="948">
  <rect x="0" y="0" width="830" height="948" fill="#0B132B"/>
  <rect x="830" y="0" width="829" height="948" fill="#FFF8E7"/>
</svg>`;

function buildNoisyCorridorSvg(): string {
  const rects: string[] = [];
  for (let i = 0; i < 60; i++) {
    const x = i * 28;
    const fill = i % 2 === 0 ? '#000000' : '#FFFFFF';
    rects.push(`<rect x="${x}" y="310" width="14" height="180" fill="${fill}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" width="1659" height="948">
  <rect x="0" y="0" width="1659" height="948" fill="#E8F1F8"/>
  ${rects.join('\n  ')}
</svg>`;
}

test('getRoadmapGeometry returns exact canonical contract', () => {
  const geo = getRoadmapGeometry({ courseId: 'c1', chapterId: 'ch1' });
  assert.equal(geo.canonicalWidth, 1659);
  assert.equal(geo.canonicalHeight, 948);
  assert.equal(geo.maxAmbientTintOpacity, 0.14);
  assert.equal(geo.safeZones.corridor.yMin, 310);
  assert.equal(geo.safeZones.corridor.yMax, 490);
});

test('sanitizer accepts valid 1659x948 SVG with internal gradient', () => {
  const res = validateAndSanitizeSvg(VALID_CALM_SEAMLESS_SVG);
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
  assert.equal(res.stats.gradients, 1);
  assert.ok(res.stats.elements >= 4);
  assert.ok(res.stats.bytes > 0 && res.stats.bytes < SVG_WARN_BYTES);
});

test('sanitizer rejects script, foreignObject, event handlers, and external refs', () => {
  const malicious = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" onload="alert(1)">
    <script>alert('xss')</script>
    <foreignObject width="100" height="100"></foreignObject>
    <use href="https://evil.example/a.svg#x"/>
    <rect width="10" height="10" fill="url(https://evil.example/grad.svg#g)"/>
  </svg>`;

  const res = validateAndSanitizeSvg(malicious);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('<script>')));
  assert.ok(res.errors.some((e) => e.includes('<foreignobject>')));
  assert.ok(res.errors.some((e) => e.includes('event handler')));
  assert.ok(res.errors.some((e) => e.includes('external href')));
  assert.ok(res.errors.some((e) => e.includes('external url()')));
  assert.ok(!res.sanitizedSvg.includes('<script>'));
  assert.ok(!res.sanitizedSvg.includes('onload='));
});

test('sanitizer rejects DOCTYPE and ENTITY declarations', () => {
  const xxe = `<!DOCTYPE svg [<!ENTITY lol "lol">]><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948"></svg>`;
  const res = validateAndSanitizeSvg(xxe);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('<!DOCTYPE>')));
  assert.ok(res.errors.some((e) => e.includes('<!ENTITY>')));
});

test('sanitizer rejects wrong or missing viewBox', () => {
  const wrongVb = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"></svg>`;
  const res = validateAndSanitizeSvg(wrongVb);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('viewBox')));
});

test('sanitizer rejects malformed unclosed XML', () => {
  const broken = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948"><g><rect x="0" y="0" width="10" height="10"/></svg>`;
  const res = validateAndSanitizeSvg(broken);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('Mismatched') || e.includes('Unclosed')));
});

test('sanitizer enforces byte size warning and hard limit', () => {
  const padWarn = '<!-- ' + 'a'.repeat(SVG_WARN_BYTES + 1024) + ' -->';
  const warnSvg = VALID_CALM_SEAMLESS_SVG.replace('</svg>', `${padWarn}</svg>`);
  const warnRes = validateAndSanitizeSvg(warnSvg);
  assert.equal(warnRes.valid, true);
  assert.ok(warnRes.warnings.some((w) => w.includes('large')));

  const padMax = '<!-- ' + 'a'.repeat(SVG_MAX_BYTES + 1024) + ' -->';
  const maxSvg = VALID_CALM_SEAMLESS_SVG.replace('</svg>', `${padMax}</svg>`);
  const maxRes = validateAndSanitizeSvg(maxSvg);
  assert.equal(maxRes.valid, false);
  assert.ok(maxRes.errors.some((e) => e.includes('hard byte limit')));
});

test('test_seamless_edges passes seamless SVG and fails asymmetric SVG', async () => {
  const passRes = await testSeamlessEdgesTool({ svg: VALID_CALM_SEAMLESS_SVG });
  assert.equal(passRes.pass, true);
  assert.ok(passRes.meanDelta <= 1, `expected near-zero meanDelta, got ${passRes.meanDelta}`);

  const failRes = await testSeamlessEdgesTool({ svg: ASYMMETRIC_SEAM_SVG });
  assert.equal(failRes.pass, false);
  assert.ok(failRes.meanDelta > 50, `expected high meanDelta, got ${failRes.meanDelta}`);
  assert.ok(failRes.worstYSegments.length > 0);
});

test('test_corridor_readability passes calm gradient and fails noisy corridor', async () => {
  const calmRes = await testCorridorReadabilityTool({ svg: VALID_CALM_SEAMLESS_SVG });
  assert.equal(calmRes.pass, true);
  assert.ok(calmRes.corridorClutterScore < 15);
  assert.ok(calmRes.hudClutterScore < 15);

  const noisyRes = await testCorridorReadabilityTool({ svg: buildNoisyCorridorSvg() });
  assert.equal(noisyRes.pass, false);
  assert.ok(noisyRes.corridorClutterScore > 42);
  assert.ok(noisyRes.recommendations.length > 0);
});

test('test_dark_and_tint evaluates light & dark variants under max 0.14 tint', async () => {
  const res = await testDarkAndTintTool({
    svg: VALID_CALM_SEAMLESS_SVG,
    darkSvg: VALID_DARK_SEAMLESS_SVG,
    tintColor: '#2D38C8',
    tintOpacity: 0.14,
  });
  assert.equal(res.pass, true);
  assert.ok(res.contrastNotes.length >= 2);
});

test('render_preview outputs WebP base64 for overlay and tiled seam strip', async () => {
  const preview = await renderPreviewTool({
    svg: VALID_CALM_SEAMLESS_SVG,
    darkSvg: VALID_DARK_SEAMLESS_SVG,
    mode: 'overlay',
    tintColor: '#2D38C8',
    tintOpacity: 0.08,
    isDark: false,
  });
  assert.ok(preview.webpBase64.startsWith('data:image/webp;base64,'));
  assert.ok(preview.seamStripBase64?.startsWith('data:image/webp;base64,'));
  assert.ok(preview.overlayBase64?.startsWith('data:image/webp;base64,'));
  assert.equal(preview.width, 830);
});

test('parseAgentSvgJson extracts fenced JSON payload', () => {
  const raw = '```json\n' + JSON.stringify({
    lightSvg: VALID_CALM_SEAMLESS_SVG,
    darkSvg: VALID_DARK_SEAMLESS_SVG,
    summary: 'Calm coastal dawn',
  }) + '\n```';

  const parsed = parseAgentSvgJson(raw);
  assert.equal(parsed.summary, 'Calm coastal dawn');
  assert.ok(parsed.lightSvg.includes('viewBox="0 0 1659 948"'));
  assert.ok(parsed.darkSvg.includes('viewBox="0 0 1659 948"'));
});

test('ModelProviderManager remembers error when circuit breakers open instead of Last error: null', async () => {
  const manager = new ModelProviderManager();
  for (let i = 0; i < 3; i++) {
    await assert.rejects(
      () =>
        manager.executeWithFallback(async () => {
          throw new Error('Upstream 404 NOT_FOUND');
        }),
      /Upstream 404 NOT_FOUND/
    );
  }

  // Next call should see OPEN circuit breakers and still include the remembered cause
  await assert.rejects(
    () =>
      manager.executeWithFallback(async () => {
        return 'unreachable';
      }),
    (err: Error) => {
      assert.ok(!err.message.includes('Last error: null'));
      assert.ok(err.message.includes('OPEN circuit breakers'));
      assert.ok(err.message.includes('Upstream 404 NOT_FOUND'));
      return true;
    }
  );
});

test('ModelProviderManager only applies requestedModel to priority 1 provider', async () => {
  const manager = new ModelProviderManager();
  const seenModels: Array<{ id: string; modelId: string }> = [];

  await assert.rejects(
    () =>
      manager.executeWithFallback(async (model, provider) => {
        seenModels.push({ id: provider.id, modelId: (model as any).modelId });
        throw new Error('force fallback');
      }, 'custom/requested-model'),
    /force fallback/
  );

  const primary = seenModels.find((s) => s.id === 'openai-primary');
  const ollama = seenModels.find((s) => s.id === 'ollama-fallback');
  assert.equal(primary?.modelId, 'custom/requested-model');
  assert.notEqual(ollama?.modelId, 'custom/requested-model');
});
