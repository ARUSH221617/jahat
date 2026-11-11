import { db } from "@/lib/db";
import crypto from "crypto";

const MCP_KEY_SETTING_KEY = "mcp_agent_api_key";
const AGENT_SYSTEM_MOBILE = "+989999999999";

export async function getOrCreateMcpAgentKey(): Promise<string> {
  try {
    const existing = await db.setting.findUnique({
      where: { key: MCP_KEY_SETTING_KEY },
    });

    if (existing?.value) {
      return existing.value;
    }

    const newKey = "jht_" + crypto.randomBytes(24).toString("hex");
    await db.setting.create({
      data: {
        key: MCP_KEY_SETTING_KEY,
        value: newKey,
      },
    });

    return newKey;
  } catch (error) {
    console.error("Error retrieving MCP agent key:", error);
    return "jht_default_agent_key";
  }
}

export async function regenerateMcpAgentKey(): Promise<string> {
  const newKey = "jht_" + crypto.randomBytes(24).toString("hex");
  await db.setting.upsert({
    where: { key: MCP_KEY_SETTING_KEY },
    update: { value: newKey },
    create: { key: MCP_KEY_SETTING_KEY, value: newKey },
  });
  return newKey;
}

export async function verifyMcpAgentAuth(req: Request): Promise<{
  isAuthenticated: boolean;
  agentUser: any | null;
  error?: string;
}> {
  const configuredKey = await getOrCreateMcpAgentKey();

  // 1. Check Authorization header: Bearer <key>
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  let providedKey: string | null = null;

  if (authHeader) {
    if (authHeader.startsWith("Bearer ") || authHeader.startsWith("bearer ")) {
      providedKey = authHeader.slice(7).trim();
    } else {
      providedKey = authHeader.trim();
    }
  }

  // 2. Check x-api-key / x-mcp-key headers
  if (!providedKey) {
    providedKey = req.headers.get("x-api-key") || req.headers.get("x-mcp-key");
  }

  // 3. Check query param: ?apiKey=...
  if (!providedKey) {
    try {
      const url = new URL(req.url);
      providedKey = url.searchParams.get("apiKey") || url.searchParams.get("key");
    } catch {
      // Ignore URL parsing errors
    }
  }

  if (!providedKey || providedKey !== configuredKey) {
    return {
      isAuthenticated: false,
      agentUser: null,
      error: "کلید دسترسی معتبر برای عامل هوش مصنوعی (AGENT) ارسال نشده است.",
    };
  }

  // Find or create the AGENT user in database
  let agentUser = await db.user.findFirst({
    where: { role: "AGENT" },
  });

  if (!agentUser) {
    try {
      agentUser = await db.user.upsert({
        where: { mobile: AGENT_SYSTEM_MOBILE },
        update: { role: "AGENT" },
        create: {
          mobile: AGENT_SYSTEM_MOBILE,
          name: "عامل هوش مصنوعی (AI Agent)",
          role: "AGENT",
        },
      });
    } catch {
      // If user creation fails, pick first admin or user as fallback
      agentUser = await db.user.findFirst();
    }
  }

  return {
    isAuthenticated: true,
    agentUser,
  };
}
