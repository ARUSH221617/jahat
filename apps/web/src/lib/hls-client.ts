import type Hls from "hls.js";

/**
 * Rewrites any AES-128 key URIs in an HLS manifest string to target the current application's origin.
 * Handles cases where the playlist was generated in development with `http://localhost:3000/api/v1/media/key...`,
 * or with relative URLs, or with a mismatched domain.
 */
export function rewriteHlsManifestKeyUris(
  manifestText: string,
  targetOrigin?: string
): string {
  const origin =
    targetOrigin || (typeof window !== "undefined" ? window.location.origin : "");
  if (!origin) return manifestText;

  return manifestText.replace(
    /(#EXT-X-KEY:[^\n\r]*?URI=["'])([^"']+)(["'])/gi,
    (fullMatch, prefix, uri, suffix) => {
      if (
        uri.includes("/api/v1/media/key") ||
        uri.includes("/api/v1/media/keyfile")
      ) {
        try {
          const parsed = new URL(uri, origin);
          // Always target our application's key endpoint on the current origin
          const newUrl = `${origin}${parsed.pathname}${parsed.search}`;
          return `${prefix}${newUrl}${suffix}`;
        } catch {
          const keyIdx = uri.indexOf("/api/v1/media/key");
          if (keyIdx !== -1) {
            return `${prefix}${origin}${uri.slice(keyIdx)}${suffix}`;
          }
        }
      }
      return fullMatch;
    }
  );
}

/**
 * Factory to configure Hls.js instances with custom loaders and xhrSetup
 * ensuring key requests always route to the current origin with credentials.
 */
export function createHlsConfig(
  HlsClass: typeof Hls,
  options: Record<string, any> = {}
): Record<string, any> {
  const BaseLoader = (HlsClass as any).DefaultConfig?.loader;

  // Custom loader that intercepts any request to /api/v1/media/key
  // and redirects it to the current window.location.origin
  class SafeMediaLoader extends (BaseLoader || class {}) {
    load(context: any, config: any, callbacks: any) {
      if (context?.url && typeof context.url === "string") {
        if (
          context.url.includes("/api/v1/media/key") ||
          context.url.includes("/api/v1/media/keyfile")
        ) {
          try {
            if (typeof window !== "undefined") {
              const currentOrigin = window.location.origin;
              const parsed = new URL(context.url, currentOrigin);
              if (
                parsed.hostname === "localhost" ||
                parsed.hostname === "127.0.0.1" ||
                parsed.origin !== currentOrigin
              ) {
                context.url = `${currentOrigin}${parsed.pathname}${parsed.search}`;
              }
            }
          } catch {
            // ignore
          }
        }
      }
      if (typeof super.load === "function") {
        super.load(context, config, callbacks);
      }
    }
  }

  // Custom playlist loader that rewrites manifest text before HLS parses it
  class SafePlaylistLoader extends SafeMediaLoader {
    load(context: any, config: any, callbacks: any) {
      const origSuccess = callbacks.onSuccess;
      callbacks.onSuccess = (
        response: any,
        stats: any,
        ctx: any,
        networkDetails: any
      ) => {
        if (typeof response?.data === "string") {
          response.data = rewriteHlsManifestKeyUris(response.data);
        }
        origSuccess(response, stats, ctx, networkDetails);
      };
      if (typeof super.load === "function") {
        super.load(context, config, callbacks);
      }
    }
  }

  const userXhrSetup = options.xhrSetup;

  return {
    ...options,
    loader: SafeMediaLoader,
    pLoader: SafePlaylistLoader,
    xhrSetup: (xhr: XMLHttpRequest, url: string) => {
      if (
        url.includes("/api/v1/media/key") ||
        url.includes("/api/v1/media/keyfile")
      ) {
        xhr.withCredentials = true;
        if (typeof window !== "undefined") {
          const currentOrigin = window.location.origin;
          try {
            const parsed = new URL(url, currentOrigin);
            if (
              parsed.hostname === "localhost" ||
              parsed.hostname === "127.0.0.1" ||
              parsed.origin !== currentOrigin
            ) {
              const targetUrl = `${currentOrigin}${parsed.pathname}${parsed.search}`;
              xhr.open("GET", targetUrl, true);
              xhr.withCredentials = true;
            }
          } catch {
            // ignore
          }
        }
      }
      if (typeof userXhrSetup === "function") {
        userXhrSetup(xhr, url);
      }
    },
  };
}
