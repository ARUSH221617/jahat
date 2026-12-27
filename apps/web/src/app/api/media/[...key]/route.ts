import { s3Get } from "@/lib/s3-storage";
import { NextRequest, NextResponse } from "next/server";
import { rewriteHlsManifestKeyUris } from "@/lib/hls-client";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ key: string[] }> },
) {
  try {
    const params = await props.params;
    if (!params.key || params.key.length === 0) {
      return new NextResponse("Key is required", { status: 400 });
    }

    const key = params.key.join("/");
    const rangeHeader = request.headers.get("range") || undefined;

    try {
      const s3Response = await s3Get(key, rangeHeader);

      if (!s3Response.Body) {
        return new NextResponse("Not Found", { status: 404 });
      }

      const responseHeaders = new Headers();

      // CORS and security headers
      responseHeaders.set("Access-Control-Allow-Origin", "*");
      responseHeaders.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
      responseHeaders.set("Access-Control-Allow-Headers", "*");
      responseHeaders.set("Accept-Ranges", "bytes");
      responseHeaders.set("X-Content-Type-Options", "nosniff");

      responseHeaders.set(
        "Content-Type",
        s3Response.ContentType || "application/octet-stream",
      );

      if (s3Response.ContentLength) {
        responseHeaders.set(
          "Content-Length",
          s3Response.ContentLength.toString(),
        );
      }

      const isPartial = Boolean(s3Response.ContentRange || (rangeHeader && s3Response.$metadata?.httpStatusCode === 206));
      if (s3Response.ContentRange) {
        responseHeaders.set("Content-Range", s3Response.ContentRange);
      }

      const lowerKey = key.toLowerCase();
      if (lowerKey.endsWith(".ts")) {
        responseHeaders.set(
          "Cache-Control",
          "public, max-age=31536000, s-maxage=31536000, immutable",
        );
      } else if (lowerKey.endsWith(".m3u8")) {
        responseHeaders.set(
          "Cache-Control",
          "public, max-age=10, s-maxage=60, stale-while-revalidate=30",
        );
      } else if (
        lowerKey.endsWith(".jpg") ||
        lowerKey.endsWith(".jpeg") ||
        lowerKey.endsWith(".webp") ||
        lowerKey.endsWith(".png")
      ) {
        responseHeaders.set(
          "Cache-Control",
          "public, max-age=86400, s-maxage=604800",
        );
      } else {
        responseHeaders.set(
          "Cache-Control",
          "public, max-age=31536000, immutable",
        );
      }

      // HLS manifest rewrite requires text manipulation
      if (lowerKey.endsWith(".m3u8")) {
        const bodyBytes = await s3Response.Body.transformToByteArray();
        const text = Buffer.from(bodyBytes).toString("utf-8");
        const host =
          request.headers.get("x-forwarded-host") ||
          request.headers.get("host") ||
          request.nextUrl.host;
        const proto =
          request.headers.get("x-forwarded-proto") ||
          request.nextUrl.protocol.replace(":", "") ||
          "https";
        const currentOrigin = `${proto}://${host}`;

        const authHeader =
          request.headers.get("authorization") ||
          request.headers.get("Authorization");
        const tokenParam =
          request.nextUrl.searchParams.get("token") ||
          request.nextUrl.searchParams.get("bearer");
        const tokenToForward = authHeader?.startsWith("Bearer ")
          ? authHeader.slice(7).trim()
          : tokenParam;

        let rewrittenText = rewriteHlsManifestKeyUris(text, currentOrigin);
        if (s3Response.LastModified instanceof Date) {
          const ver = s3Response.LastModified.getTime();
          rewrittenText = rewrittenText.replace(
            /^([^#\s][^\r\n]*?\.(?:ts|m3u8))(\r?)$/gm,
            `$1?v=${ver}$2`,
          );
        }
        if (tokenToForward) {
          const encodedToken = encodeURIComponent(tokenToForward);
          rewrittenText = rewrittenText.replace(
            /(#EXT-X-KEY:[^\n\r]*?URI=["'][^"']+)(["'])/gi,
            (match, p1, p2) => {
              if (p1.includes("token=") || p1.includes("grant=")) return match;
              const sep = p1.includes("?") ? "&" : "?";
              return `${p1}${sep}token=${encodedToken}${p2}`;
            },
          );
          rewrittenText = rewrittenText.replace(
            /^([^#\s][^\r\n]*?\.m3u8(?:\?[^\r\n]*)?)(\r?)$/gm,
            (match, p1, p2) => {
              if (p1.includes("token=") || p1.includes("grant=")) return match;
              const sep = p1.includes("?") ? "&" : "?";
              return `${p1}${sep}token=${encodedToken}${p2}`;
            },
          );
          responseHeaders.set("Cache-Control", "private, no-store");
        }
        const rewrittenBuffer = Buffer.from(rewrittenText, "utf-8");
        responseHeaders.set("Content-Type", "application/vnd.apple.mpegurl");
        responseHeaders.set("Content-Length", rewrittenBuffer.length.toString());
        return new Response(rewrittenBuffer, {
          status: 200,
          headers: responseHeaders,
        });
      }

      // For media files & byte-range streaming: stream directly via transformToWebStream without buffering heap memory
      const stream = s3Response.Body.transformToWebStream();
      return new Response(stream, {
        status: isPartial ? 206 : 200,
        headers: responseHeaders,
      });
    } catch (s3Error: any) {
      if (
        s3Error.name === "NoSuchKey" ||
        s3Error.$metadata?.httpStatusCode === 404
      ) {
        return new NextResponse("Not Found", { status: 404 });
      }
      console.error("Error fetching object from S3:", s3Error);
      return new NextResponse("Internal Server Error", { status: 500 });
    }
  } catch (error) {
    console.error("Error processing media request:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
