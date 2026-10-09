import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { McpClient } from "@/lib/ai/mcp/client";

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const server = await db.mcpServer.findUnique({
      where: { id },
    });

    if (!server) {
      return NextResponse.json({ error: "MCP Server not found" }, { status: 404 });
    }

    const client = new McpClient({
      id: server.id,
      name: server.name,
      type: server.type as any,
      url: server.url,
      command: server.command,
      args: server.args as any,
      env: server.env as any,
      headers: server.headers as any,
    });

    const pingResult = await client.ping();
    const tools = await client.listTools();

    return NextResponse.json({
      connected: pingResult.ok,
      message: pingResult.message,
      toolsCount: tools.length,
      tools,
    });
  } catch (error: any) {
    console.error("Error testing MCP connection:", error);
    return NextResponse.json(
      { connected: false, error: error?.message || "Failed to connect" },
      { status: 500 }
    );
  }
}
