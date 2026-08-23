import { tool } from "ai";
import { z } from "zod";
import { db } from "@/lib/db";
import { McpClient } from "./client";

/**
 * Loads all active MCP servers from DB, discovers their tools,
 * and dynamically transforms them into Vercel AI SDK tools.
 */
export async function getMcpAiTools(): Promise<Record<string, any>> {
  try {
    const activeServers = await db.mcpServer.findMany({
      where: { isEnabled: true },
    });

    if (!activeServers || activeServers.length === 0) {
      return {};
    }

    const mcpAiTools: Record<string, any> = {};

    for (const server of activeServers) {
      const client = new McpClient({
        id: server.id,
        name: server.name,
        type: server.type as "sse" | "stdio" | "http",
        url: server.url,
        command: server.command,
        args: server.args as any,
        env: server.env as any,
        headers: server.headers as any,
      });

      try {
        const toolsList = await client.listTools();

        for (const t of toolsList) {
          const sanitizedToolName = `mcp_${server.name.replace(/[^a-zA-Z0-9_]/g, "_")}_${t.name.replace(/[^a-zA-Z0-9_]/g, "_")}`;

          // Create dynamic Vercel AI SDK Tool
          mcpAiTools[sanitizedToolName] = tool({
            description: `[MCP: ${server.name}] ${t.description || t.name}`,
            inputSchema: z.object({}).passthrough(),
            execute: async (args: any) => {
              return await client.callTool(t.name, args);
            },
          } as any);
        }
      } catch (err) {
        console.warn(`[MCP Adapter] Could not load tools for server: ${server.name}`, err);
      }
    }

    return mcpAiTools;
  } catch (error) {
    console.error("[MCP Adapter] Error loading MCP tools:", error);
    return {};
  }
}
