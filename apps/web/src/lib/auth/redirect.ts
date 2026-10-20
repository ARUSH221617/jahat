/**
 * Sanitizes redirect URLs to prevent open redirect vulnerabilities.
 * Strictly permits only relative internal paths (e.g., `/dashboard`, `/cart`, `/courses/123`).
 * Disallows protocol-relative URLs (`//evil.com`), absolute URLs (`https://evil.com`),
 * backslash tricks (`/\evil.com`), and javascript/data URI schemes.
 */
export function sanitizeRedirectUrl(
  redirectUrl?: string | null,
  fallback: string = "/dashboard"
): string {
  if (!redirectUrl || typeof redirectUrl !== "string") {
    return fallback;
  }

  const trimmed = redirectUrl.trim();

  // Must start with a single slash
  if (!trimmed.startsWith("/")) {
    return fallback;
  }

  // Disallow protocol-relative URLs (e.g., //evil.com)
  if (trimmed.startsWith("//")) {
    return fallback;
  }

  // Disallow backslash variations (e.g., /\evil.com, /\\evil.com)
  if (trimmed.includes("\\")) {
    return fallback;
  }

  // Disallow URI schemes like /javascript:... or /http:...
  const lower = trimmed.toLowerCase();
  if (
    lower.includes("javascript:") ||
    lower.includes("data:") ||
    lower.includes("vbscript:")
  ) {
    return fallback;
  }

  // Disallow control characters
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return fallback;
    }
  }

  return trimmed;
}
