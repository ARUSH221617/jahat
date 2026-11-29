import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getOrCreateMcpAgentKey, regenerateMcpAgentKey } from "@/lib/mcp/auth";
import { MCP_ADMIN_TOOLS, isMcpToolPermitted } from "@/lib/mcp/server-tools";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";

  const canAccess =
    role === "ADMIN" || (await hasPermission(role, "mcp.access")) || (await hasPermission(role, "settings.access"));

  if (!session?.user || !canAccess) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = await getOrCreateMcpAgentKey();

  const toolsStatus = await Promise.all(
    MCP_ADMIN_TOOLS.map(async (tool) => {
      const isAllowed = await isMcpToolPermitted("AGENT", tool);
      return {
        name: tool.name,
        description: tool.description,
        permissionKey: tool.permissionKey,
        isAllowed,
      };
    })
  );

  return NextResponse.json({
    apiKey,
    endpoint: "/api/mcp",
    role: "AGENT",
    totalTools: toolsStatus.length,
    allowedToolsCount: toolsStatus.filter((t) => t.isAllowed).length,
    tools: toolsStatus,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";

  const canAccess =
    role === "ADMIN" || (await hasPermission(role, "mcp.access")) || (await hasPermission(role, "settings.access"));

  if (!session?.user || !canAccess) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const newKey = await regenerateMcpAgentKey();

  return NextResponse.json({
    success: true,
    apiKey: newKey,
    message: "کلید دسترسی عامل هوشمند با موفقیت بازتولید شد.",
  });
}
