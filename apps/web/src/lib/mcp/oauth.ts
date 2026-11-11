import crypto from "crypto";
import { getOrCreateMcpAgentKey } from "./auth";

interface AuthCodeData {
  code: string;
  clientId: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  redirectUri: string;
  expiresAt: number;
}

// Global store to survive module reloads in Next.js development server
declare global {
  // eslint-disable-next-line no-var
  var __mcpOAuthCodes: Map<string, AuthCodeData> | undefined;
}

if (!global.__mcpOAuthCodes) {
  global.__mcpOAuthCodes = new Map<string, AuthCodeData>();
}

const codesStore = global.__mcpOAuthCodes;

export function createAuthorizationCode(params: {
  clientId: string;
  codeChallenge: string;
  codeChallengeMethod?: string;
  redirectUri: string;
}): string {
  // Clean expired codes
  const now = Date.now();
  for (const [key, item] of codesStore.entries()) {
    if (item.expiresAt < now) {
      codesStore.delete(key);
    }
  }

  const code = "authcode_" + crypto.randomBytes(20).toString("hex");
  codesStore.set(code, {
    code,
    clientId: params.clientId,
    codeChallenge: params.codeChallenge,
    codeChallengeMethod: params.codeChallengeMethod || "S256",
    redirectUri: params.redirectUri,
    expiresAt: now + 10 * 60 * 1000, // 10 minutes
  });

  return code;
}

export async function exchangeAuthorizationCode(params: {
  code: string;
  codeVerifier: string;
  redirectUri?: string;
}): Promise<{ success: boolean; token?: string; error?: string }> {
  const entry = codesStore.get(params.code);

  if (!entry) {
    return { success: false, error: "Invalid or expired authorization code" };
  }

  if (entry.expiresAt < Date.now()) {
    codesStore.delete(params.code);
    return { success: false, error: "Authorization code has expired" };
  }

  // Verify PKCE
  let isPkceValid = false;
  if (entry.codeChallengeMethod === "plain") {
    isPkceValid = params.codeVerifier === entry.codeChallenge;
  } else {
    // S256 (default)
    const calculatedChallenge = crypto
      .createHash("sha256")
      .update(params.codeVerifier)
      .digest("base64url");
    isPkceValid = calculatedChallenge === entry.codeChallenge;
  }

  if (!isPkceValid) {
    return { success: false, error: "PKCE verification failed: invalid code_verifier" };
  }

  // One-time use: delete code
  codesStore.delete(params.code);

  // Return real Agent API Key as access_token
  const agentKey = await getOrCreateMcpAgentKey();
  return { success: true, token: agentKey };
}
