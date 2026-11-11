import { NextResponse } from "next/server";
import { exchangeAuthorizationCode } from "./oauth";

export async function handleTokenRequest(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let grantType = "";
    let code = "";
    let codeVerifier = "";
    let redirectUri = "";

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text();
      const params = new URLSearchParams(text);
      grantType = params.get("grant_type") || "";
      code = params.get("code") || "";
      codeVerifier = params.get("code_verifier") || "";
      redirectUri = params.get("redirect_uri") || "";
    } else if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      grantType = body.grant_type || "";
      code = body.code || "";
      codeVerifier = body.code_verifier || "";
      redirectUri = body.redirect_uri || "";
    } else {
      // Fallback to URL search params
      const url = new URL(req.url);
      grantType = url.searchParams.get("grant_type") || "";
      code = url.searchParams.get("code") || "";
      codeVerifier = url.searchParams.get("code_verifier") || "";
      redirectUri = url.searchParams.get("redirect_uri") || "";
    }

    if (grantType !== "authorization_code") {
      return NextResponse.json(
        { error: "unsupported_grant_type", error_description: "Only authorization_code grant is supported" },
        { status: 400 }
      );
    }

    if (!code || !codeVerifier) {
      return NextResponse.json(
        { error: "invalid_request", error_description: "Missing required parameters: code and code_verifier" },
        { status: 400 }
      );
    }

    const result = await exchangeAuthorizationCode({
      code,
      codeVerifier,
      redirectUri,
    });

    if (!result.success || !result.token) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: result.error || "Failed to exchange authorization code" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        access_token: result.token,
        token_type: "Bearer",
        expires_in: 31536000, // 1 year
        scope: "mcp:all",
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          Pragma: "no-cache",
        },
      }
    );
  } catch (err: any) {
    console.error("Error in handleTokenRequest:", err);
    return NextResponse.json(
      { error: "server_error", error_description: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}
