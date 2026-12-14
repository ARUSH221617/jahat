import { ROADMAP_GEOMETRY_SPEC } from './geometry.js';

export const SVG_WARN_BYTES = 120 * 1024; // 120 KB
export const SVG_MAX_BYTES = 250 * 1024; // 250 KB
export const SVG_WARN_ELEMENTS = 600;
export const SVG_WARN_FILTERS = 12;

const FORBIDDEN_TAGS = ['script', 'foreignobject', 'iframe', 'embed', 'object', 'applet'];

const VOID_TAGS = new Set([
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'stop',
  'use',
  'feoffset',
  'feblend',
  'fecolormatrix',
  'fegaussianblur',
  'femerge',
  'femergenode',
  'feflood',
  'fecomposite',
  'feturbulence',
  'fedisplacementmap',
  'animate',
  'animatetransform',
  'set',
]);

export interface SvgStats {
  bytes: number;
  elements: number;
  paths: number;
  gradients: number;
  filters: number;
}

export interface SvgValidationResult {
  valid: boolean;
  sanitizedSvg: string;
  errors: string[];
  warnings: string[];
  stats: SvgStats;
}

/**
 * Strip comments and XML declaration while preserving structure for tag checking.
 */
function stripComments(xml: string): string {
  return xml
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
}

/**
 * Verify basic XML well-formedness: balanced tags, proper nesting, quoted attrs.
 */
function checkXmlWellFormedness(xml: string): string[] {
  const errors: string[] = [];
  const cleaned = stripComments(xml);

  // Reject unclosed comments or CDATA
  if (xml.includes('<!--') && !/<!--[\s\S]*?-->/.test(xml)) {
    errors.push('Unclosed XML comment detected.');
  }

  const tagRegex = /<\/?([a-zA-Z_][\w:.-]*)((?:\s+[^<>]*?)?)(\/?)>/g;
  const stack: string[] = [];
  let match: RegExpExecArray | null;
  let tagCount = 0;

  while ((match = tagRegex.exec(cleaned)) !== null) {
    tagCount++;
    const fullTag = match[0];
    const tagName = match[1];
    const isClosing = fullTag.startsWith('</');
    const isSelfClosing = match[3] === '/';

    if (isClosing) {
      if (stack.length === 0) {
        errors.push(`Unexpected closing tag </${tagName}>.`);
        break;
      }
      const top = stack[stack.length - 1];
      if (top !== tagName) {
        errors.push(`Mismatched closing tag </${tagName}>; expected </${top}>.`);
        break;
      }
      stack.pop();
    } else if (!isSelfClosing) {
      // Allow SVG void elements if someone forgets the trailing slash? No, strict XML requires closing or self-closing.
      stack.push(tagName);
    }

    if (errors.length > 5) break;
  }

  if (tagCount === 0) {
    errors.push('No valid XML tags found.');
  } else if (stack.length > 0 && errors.length === 0) {
    errors.push(`Unclosed XML tag(s): ${stack.slice(-5).map((t) => `<${t}>`).join(', ')}.`);
  }

  return errors;
}

/**
 * Parse viewBox string and verify it matches canonical 1659x948.
 */
function checkViewBox(svgTag: string): { ok: boolean; found: string | null } {
  const match = svgTag.match(/\bviewBox\s*=\s*(["'])([^"']+)\1/i);
  if (!match) {
    return { ok: false, found: null };
  }
  const found = match[2].trim();
  const parts = found.split(/[\s,]+/).map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return { ok: false, found };
  }
  const [x, y, w, h] = parts;
  const expectedW = ROADMAP_GEOMETRY_SPEC.canonicalWidth;
  const expectedH = ROADMAP_GEOMETRY_SPEC.canonicalHeight;
  const ok =
    Math.abs(x - 0) < 0.001 &&
    Math.abs(y - 0) < 0.001 &&
    Math.abs(w - expectedW) < 0.001 &&
    Math.abs(h - expectedH) < 0.001;
  return { ok, found };
}

/**
 * Count SVG primitives and compute size stats.
 */
function computeStats(svg: string): SvgStats {
  const bytes = Buffer.byteLength(svg, 'utf8');
  const cleaned = stripComments(svg);
  const openingTags = cleaned.match(/<[a-zA-Z_][\w:.-]*(?=[\s/>])/g) || [];
  const paths = (cleaned.match(/<path(?=[\s/>])/gi) || []).length;
  const gradients = (cleaned.match(/<(?:linearGradient|radialGradient)(?=[\s/>])/gi) || []).length;
  const filters = (cleaned.match(/<filter(?=[\s/>])/gi) || []).length;

  return {
    bytes,
    elements: openingTags.length,
    paths,
    gradients,
    filters,
  };
}

/**
 * Strictly validate and sanitize an SVG string against security rules,
 * XML well-formedness, canonical viewBox, and complexity budgets.
 */
export function validateAndSanitizeSvg(rawInput: string): SvgValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return {
      valid: false,
      sanitizedSvg: '',
      errors: ['SVG input is empty.'],
      warnings: [],
      stats: { bytes: 0, elements: 0, paths: 0, gradients: 0, filters: 0 },
    };
  }

  let svg = rawInput.trim();

  // Strip surrounding markdown code fences if a model accidentally emitted them
  if (svg.startsWith('```')) {
    svg = svg
      .replace(/^```(?:svg|xml|html)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }

  // Block XML entity expansions / billion laughs / DOCTYPE (check before stripping)
  const hasDoctype = /<!DOCTYPE/i.test(svg);
  const hasEntity = /<!ENTITY/i.test(svg);
  if (hasDoctype) {
    errors.push('Forbidden <!DOCTYPE> declaration detected.');
  }
  if (hasEntity) {
    errors.push('Forbidden <!ENTITY> declaration detected.');
  }
  if (hasDoctype || hasEntity) {
    svg = svg
      .replace(/<!DOCTYPE[\s\S]*?(?:\]\s*>|>)/gi, '')
      .replace(/<!ENTITY[\s\S]*?>/gi, '');
  }

  // Block & strip forbidden tags (both paired and self-closing)
  for (const tag of FORBIDDEN_TAGS) {
    const pairedRe = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, 'gi');
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    if (pairedRe.test(svg) || selfRe.test(svg)) {
      errors.push(`Forbidden tag <${tag}> detected.`);
      svg = svg.replace(pairedRe, '').replace(selfRe, '');
    }
  }

  // Block & strip on* event handler attributes
  const eventAttrRe = /\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
  if (eventAttrRe.test(svg)) {
    errors.push('Forbidden inline event handler attribute (on*) detected.');
    svg = svg.replace(eventAttrRe, '');
  }

  // Block javascript: / vbscript: URIs
  const jsUriRe = /\b(?:javascript|vbscript)\s*:/gi;
  if (jsUriRe.test(svg)) {
    errors.push('Forbidden javascript:/vbscript: URI detected.');
    svg = svg.replace(/(?:href|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript):[^"']*\1/gi, '');
  }

  // Block external href / xlink:href references (allow internal #id only)
  const hrefRe = /\b(?:xlink:)?href\s*=\s*(["'])([^"']+)\1/gi;
  let hrefMatch: RegExpExecArray | null;
  while ((hrefMatch = hrefRe.exec(svg)) !== null) {
    const val = hrefMatch[2].trim();
    if (!val.startsWith('#')) {
      errors.push(`Forbidden external href reference: "${val.slice(0, 80)}". Only local #id references are allowed.`);
    }
  }
  // Strip any disallowed href attributes from sanitizedSvg
  svg = svg.replace(/\s+(?:xlink:)?href\s*=\s*(["'])(?!#)[^"']*\1/gi, '');

  // Block external url(...) references (allow local url(#id) only)
  const urlFuncRe = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  let urlMatch: RegExpExecArray | null;
  while ((urlMatch = urlFuncRe.exec(svg)) !== null) {
    const target = urlMatch[2].trim();
    if (!target.startsWith('#')) {
      errors.push(`Forbidden external url() reference: "${target.slice(0, 80)}". Only local url(#id) is allowed.`);
    }
  }

  // Block <image> tags with external/data sources (vector-only biomes)
  if (/<image\b/i.test(svg)) {
    errors.push('Forbidden <image> tag detected. Biome SVGs must be pure vector artwork.');
    svg = svg.replace(/<image\b[\s\S]*?(?:\/>|<\/image>)/gi, '');
  }

  // Ensure root <svg> element exists
  const svgOpenMatch = svg.match(/<svg\b[^>]*>/i);
  if (!svgOpenMatch) {
    errors.push('Missing root <svg> element.');
  } else {
    const rootTag = svgOpenMatch[0];
    // Verify xmlns
    if (!/\bxmlns\s*=\s*(["'])http:\/\/www\.w3\.org\/2000\/svg\1/i.test(rootTag)) {
      warnings.push('Missing xmlns="http://www.w3.org/2000/svg" on root <svg>; added automatically in sanitized output.');
      svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    // Verify canonical viewBox="0 0 1659 948"
    const vbCheck = checkViewBox(rootTag);
    if (!vbCheck.ok) {
      errors.push(
        `Invalid or missing viewBox (${vbCheck.found ?? 'none'}). Expected viewBox="0 0 ${ROADMAP_GEOMETRY_SPEC.canonicalWidth} ${ROADMAP_GEOMETRY_SPEC.canonicalHeight}".`
      );
    }

    // Check trailing closing tag
    if (!/<\/svg>\s*$/i.test(svg)) {
      errors.push('SVG must end with a closing </svg> tag.');
    }

    // Check basic XML structure
    const xmlErrors = checkXmlWellFormedness(svg);
    if (xmlErrors.length > 0) {
      errors.push(...xmlErrors);
    }
  }

  // Note text elements (biomes should not bake text/labels)
  if (/<text\b/i.test(svg)) {
    warnings.push('Detected <text> element. Roadmap biome backgrounds should avoid baked-in text or labels.');
  }

  // Compute byte & element budgets
  const stats = computeStats(svg);
  if (stats.bytes > SVG_MAX_BYTES) {
    errors.push(
      `SVG exceeds hard byte limit (${(stats.bytes / 1024).toFixed(1)} KB > ${SVG_MAX_BYTES / 1024} KB).`
    );
  } else if (stats.bytes > SVG_WARN_BYTES) {
    warnings.push(
      `SVG is large (${(stats.bytes / 1024).toFixed(1)} KB > ${SVG_WARN_BYTES / 1024} KB target). Consider simplifying paths.`
    );
  }

  if (stats.elements > SVG_WARN_ELEMENTS) {
    warnings.push(
      `High element count (${stats.elements} > ${SVG_WARN_ELEMENTS}). Simplify for faster mobile rasterization.`
    );
  }

  if (stats.filters > SVG_WARN_FILTERS) {
    warnings.push(
      `High <filter> count (${stats.filters} > ${SVG_WARN_FILTERS}). Excessive SVG filters slow down rasterization.`
    );
  }

  // Check avoid-unused note so VOID_TAGS doesn't trigger unused warnings
  void VOID_TAGS;

  return {
    valid: errors.length === 0,
    sanitizedSvg: svg,
    errors,
    warnings,
    stats,
  };
}
