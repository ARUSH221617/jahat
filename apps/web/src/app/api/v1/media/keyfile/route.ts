import { NextRequest, NextResponse } from "next/server";
import { verifyKeyGrant } from "@/lib/v1/hls";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/media/keyfile?grant=<signedGrant>
 *
 * The HLS #EXT-X-KEY URI points here. Verifies the short-lived, HMAC-signed
 * grant and returns the raw AES-128 key (16 bytes) as application/octet-stream
 * — the exact format the HLS demuxer expects. Handles OPTIONS for HLS.
 */
export async function GET(request: NextRequest) {
  const grant = request.nextUrl.searchParams.get("grant");
  if (!grant) {
    return new NextResponse("grant required", { status: 400, headers: cors(request) });
  }

  const verified = verifyKeyGrant(grant);
  if (!verified) {
    return new NextResponse("invalid or expired grant", {
      status: 403,
      headers: cors(request),
    });
  }

  return new NextResponse(new Uint8Array(verified.key), {
    status: 200,
    headers: {
      ...cors(request),
      "Content-Type": "application/octet-stream",
      "Content-Length": String(verified.key.length),
      "Cache-Control": "no-store",
    },
  });
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(request) });
}

function cors(request?: NextRequest): Record<string, string> {
  const origin = request?.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin || "*",
    ...(origin ? { "Access-Control-Allow-Credentials": "true" } : {}),
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device-Token",
  };
}
