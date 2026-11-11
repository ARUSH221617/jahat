/**
 * Client-safe SVG sanitization utility.
 * Strips script tags, event handlers, and dangerous foreign entities.
 * Contains no server-side or Node.js dependencies.
 */

export function sanitizeSvg(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== "string") {
    return "";
  }

  // 1. Extract outermost <svg>...</svg> using greedy matching to support nested SVGs
  const svgMatch = rawSvg.match(/<svg[\s\S]*<\/svg>/i);
  if (!svgMatch) {
    return "";
  }
  let svg = svgMatch[0];

  // 2. Remove <script> tags and contents
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, "");

  // 3. Remove inline event handlers (onload, onclick, onerror, onmouseover, etc.)
  svg = svg.replace(/\s+on[a-z]+\s*=\s*(["'][^"']*["']|[^\s>]+)/gi, "");

  // 4. Remove javascript: pseudo-protocol in href or xlink:href
  svg = svg.replace(/(href|xlink:href)\s*=\s*["']\s*javascript:[^"']*["']/gi, "");

  // 5. Remove dangerous foreign elements
  svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "");
  svg = svg.replace(/<(iframe|embed|object)[\s\S]*?<\/\1>/gi, "");

  // 6. Ensure xmlns attribute is present
  if (!svg.includes("xmlns=")) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  // 7. Ensure viewBox is present if width & height are numerical but viewBox is missing
  if (!svg.includes("viewBox=")) {
    const widthMatch = svg.match(/\bwidth=["'](\d+)(?:px)?["']/i);
    const heightMatch = svg.match(/\bheight=["'](\d+)(?:px)?["']/i);
    if (widthMatch && heightMatch) {
      const w = widthMatch[1];
      const h = heightMatch[1];
      svg = svg.replace(/<svg\b/i, `<svg viewBox="0 0 ${w} ${h}"`);
    }
  }

  return svg.trim();
}
