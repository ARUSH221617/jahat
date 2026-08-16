import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { McpClient } from "@/lib/ai/mcp/client";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const servers = await db.mcpServer.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(servers);
  } catch (error: any) {
    console.error("Error fetching MCP servers:", error);
    return NextResponse.json(
      { error: "Failed to fetch MCP servers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, type, url, command, args, env, headers, isEnabled } = body;

    if (!name || !type) {
      return NextResponse.json(
        { error: "Server name and type are required" },
        { status: 400 }
      );
    }

    const server = await db.mcpServer.create({
      data: {
        name: name.trim(),
        type: type || "sse",
        url: url?.trim() || null,
        command: command?.trim() || null,
        args: args || null,
        env: env || null,
        headers: headers || null,
        isEnabled: isEnabled !== undefined ? isEnabled : true,
      },
    });

    return NextResponse.json(server, { status: 201 });
  } catch (error: any) {
    console.error("Error creating MCP server:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create MCP server" },
      { status: 500 }
    );
  }
}
