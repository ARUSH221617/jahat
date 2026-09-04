import React from "react";
import { redirect } from "next/navigation";
import { createAuthorizationCode } from "@/lib/mcp/oauth";
import { AuthorizeClient } from "./AuthorizeClient";
import { AlertTriangle, Bot } from "lucide-react";
import Link from "next/link";

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export const dynamic = "force-dynamic";

export default async function AuthorizePage({ searchParams }: PageProps) {
  const params = await searchParams;

  const clientId = typeof params.client_id === "string" ? params.client_id : "";
  const codeChallenge = typeof params.code_challenge === "string" ? params.code_challenge : "";
  const codeChallengeMethod =
    typeof params.code_challenge_method === "string" ? params.code_challenge_method : "S256";
  const redirectUri = typeof params.redirect_uri === "string" ? params.redirect_uri : "";
  const state = typeof params.state === "string" ? params.state : "";
  const auto = typeof params.auto === "string" ? params.auto : "";
  const prompt = typeof params.prompt === "string" ? params.prompt : "";

  // Validate required OAuth 2.0 PKCE parameters
  if (!redirectUri) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-muted/20 font-sans text-right" dir="rtl">
        <div className="w-full max-w-md rounded-[28px] bg-card border border-border/80 p-6 shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-[18px] bg-rose-500/10 text-rose-500 flex items-center justify-center border border-rose-500/20">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-foreground">خطا در پارامترهای احراز هویت</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            پارامتر <code className="font-mono text-rose-500">redirect_uri</code> در درخواست ارسالی یافت نشد. لطفاً اتصال سرور MCP را در کلاینت بررسی فرمایید.
          </p>
          <Link
            href="/admin/settings/mcp"
            className="inline-block text-xs font-bold text-[#7122fa] hover:underline"
          >
            رفتن به پنل تنظیمات MCP
          </Link>
        </div>
      </div>
    );
  }

  // Issue temporary authorization code (valid for 10 minutes)
  const code = createAuthorizationCode({
    clientId,
    codeChallenge,
    codeChallengeMethod,
    redirectUri,
  });

  // Build target callback URL
  let callbackUrl = "";
  try {
    const urlObj = new URL(redirectUri);
    urlObj.searchParams.set("code", code);
    if (state) {
      urlObj.searchParams.set("state", state);
    }
    callbackUrl = urlObj.toString();
  } catch {
    // If redirectUri is relative or malformed
    const sep = redirectUri.includes("?") ? "&" : "?";
    callbackUrl = `${redirectUri}${sep}code=${encodeURIComponent(code)}${
      state ? `&state=${encodeURIComponent(state)}` : ""
    }`;
  }

  // Build cancel URL
  let cancelUrl = "";
  try {
    const cancelObj = new URL(redirectUri);
    cancelObj.searchParams.set("error", "access_denied");
    cancelObj.searchParams.set("error_description", "User rejected the authorization request");
    if (state) {
      cancelObj.searchParams.set("state", state);
    }
    cancelUrl = cancelObj.toString();
  } catch {
    const sep = redirectUri.includes("?") ? "&" : "?";
    cancelUrl = `${redirectUri}${sep}error=access_denied&state=${encodeURIComponent(state)}`;
  }

  // Immediate redirect if requested
  if (prompt === "none" || auto === "1" || auto === "true") {
    redirect(callbackUrl);
  }

  return (
    <AuthorizeClient
      callbackUrl={callbackUrl}
      cancelUrl={cancelUrl}
      clientId={clientId}
      redirectUri={redirectUri}
      codeChallengeMethod={codeChallengeMethod}
    />
  );
}
