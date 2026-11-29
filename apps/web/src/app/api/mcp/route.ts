import { NextRequest, NextResponse } from "next/server";
import { verifyMcpAgentAuth } from "@/lib/mcp/auth";
import { MCP_ADMIN_TOOLS, getPermittedMcpTools, isMcpToolPermitted } from "@/lib/mcp/server-tools";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, x-api-key, x-mcp-key",
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function GET(req: NextRequest) {
  const authResult = await verifyMcpAgentAuth(req);

  const permittedTools = authResult.isAuthenticated
    ? await getPermittedMcpTools("AGENT")
    : [];

  return NextResponse.json(
    {
      name: "jahat-admin-mcp",
      description: "Jahat Admin Panel Model Context Protocol (MCP) Server for AI Agents",
      version: "1.0.0",
      protocolVersion: "2024-11-05",
      authenticated: authResult.isAuthenticated,
      role: "AGENT",
      permittedToolsCount: permittedTools.length,
      tools: permittedTools.map((t) => ({
        name: t.name,
        description: t.description,
        permissionKey: t.permissionKey,
      })),
      message: authResult.isAuthenticated
        ? "اتصال به سرور MCP جهات با موفقیت برقرار است."
        : "جهت دسترسی کامل به ابزارها، کلید Agent API Key را در هدر Authorization یا پارامتر apiKey ارسال نمایید.",
    },
    {
      headers: CORS_HEADERS,
    }
  );
}

export async function POST(req: NextRequest) {
  const authResult = await verifyMcpAgentAuth(req);
  if (!authResult.isAuthenticated) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: authResult.error || "Unauthorized: Invalid or missing Agent API Key",
        },
      },
      {
        status: 401,
        headers: {
          ...CORS_HEADERS,
          "WWW-Authenticate": 'Bearer resource_metadata="/.well-known/oauth-protected-resource"',
        },
      }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: {
          code: -32700,
          message: "Parse error: Invalid JSON",
        },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { id = null, method, params = {} } = body;

  switch (method) {
    case "initialize": {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2024-11-05",
            serverInfo: {
              name: "jahat-admin-mcp",
              version: "1.0.0",
            },
            capabilities: {
              tools: {},
            },
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    case "ping": {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id,
          result: {},
        },
        { headers: CORS_HEADERS }
      );
    }

    case "tools/list": {
      const permittedTools = await getPermittedMcpTools("AGENT");

      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id,
          result: {
            tools: permittedTools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              inputSchema: tool.inputSchema,
            })),
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    case "tools/call": {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};

      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === toolName);

      if (!tool) {
        return NextResponse.json(
          {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32601,
              message: `ابزار مورد نظر '${toolName}' یافت نشد.`,
            },
          },
          { headers: CORS_HEADERS }
        );
      }

      // Enforce dynamic RBAC check at execution time
      const isAllowed = await isMcpToolPermitted("AGENT", tool);
      if (!isAllowed) {
        return NextResponse.json(
          {
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: `خطای سطح دسترسی (RBAC Permission Denied): دسترسی نقش AGENT به ابزار '${tool.name}' به دلیل غیرفعال بودن مجوز '${tool.permissionKey}' مسدود شده است. لطفاً با مدیر ارشد جهت فعال‌سازی در ماتریس دسترسی‌ها تماس بگیرید.`,
                },
              ],
              isError: true,
            },
          },
          { headers: CORS_HEADERS }
        );
      }

      try {
        const result = await tool.handler(toolArgs, {
          agentUser: authResult.agentUser,
        });

        return NextResponse.json(
          {
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: typeof result === "string" ? result : JSON.stringify(result, null, 2),
                },
              ],
              isError: false,
            },
          },
          { headers: CORS_HEADERS }
        );
      } catch (err: any) {
        console.error(`Error executing MCP tool ${toolName}:`, err);
        return NextResponse.json(
          {
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: `خطا در اجرای ابزار: ${err.message || "خطای نامشخص"}`,
                },
              ],
              isError: true,
            },
          },
          { headers: CORS_HEADERS }
        );
      }
    }

    default: {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id,
          error: {
            code: -32601,
            message: `Method '${method}' not found`,
          },
        },
        { headers: CORS_HEADERS }
      );
    }
  }
}
