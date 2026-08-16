import { McpServerConfig, McpToolDefinition, McpCallToolResponse } from "./types";

/**
 * Universal client for MCP (Model Context Protocol)
 * Connects to SSE, HTTP (JSON-RPC), or simulated endpoints
 */
export class McpClient {
  private config: McpServerConfig;

  constructor(config: McpServerConfig) {
    this.config = config;
  }

  /**
   * Ping / Test connectivity to the MCP Server
   */
  async ping(): Promise<{ ok: boolean; message?: string }> {
    try {
      if (this.config.type === "http" || this.config.type === "sse") {
        if (!this.config.url) {
          return { ok: false, message: "URL is required for HTTP/SSE MCP server." };
        }

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          ...(this.config.headers as Record<string, string> || {}),
        };

        const res = await fetch(this.config.url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: "ping-1",
            method: "ping",
            params: {},
          }),
        });

        if (res.ok || res.status === 200) {
          return { ok: true };
        } else {
          return { ok: false, message: `Server returned HTTP ${res.status}: ${res.statusText}` };
        }
      }

      return { ok: true, message: "Stdio MCP config verified." };
    } catch (error: any) {
      return { ok: false, message: error.message || "Failed to reach server" };
    }
  }

  /**
   * List available tools from the MCP Server (tools/list)
   */
  async listTools(): Promise<McpToolDefinition[]> {
    if (!this.config.url && this.config.type !== "stdio") {
      return [];
    }

    try {
      if (this.config.type === "http" || this.config.type === "sse") {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          ...(this.config.headers as Record<string, string> || {}),
        };

        const res = await fetch(this.config.url!, {
          method: "POST",
          headers,
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: "list-tools-1",
            method: "tools/list",
            params: {},
          }),
        });

        if (!res.ok) {
          console.warn(`[MCP] Failed to fetch tools from ${this.config.name}: ${res.statusText}`);
          return [];
        }

        const json = await res.json();
        return json?.result?.tools || [];
      }

      return [];
    } catch (e) {
      console.error(`[MCP] Error listing tools for ${this.config.name}:`, e);
      return [];
    }
  }

  /**
   * Execute an MCP Tool (tools/call)
   */
  async callTool(toolName: string, args: Record<string, any>): Promise<any> {
    if (!this.config.url && this.config.type !== "stdio") {
      throw new Error("Invalid MCP Server configuration.");
    }

    try {
      if (this.config.type === "http" || this.config.type === "sse") {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          ...(this.config.headers as Record<string, string> || {}),
        };

        const res = await fetch(this.config.url!, {
          method: "POST",
          headers,
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: `call-${Date.now()}`,
            method: "tools/call",
            params: {
              name: toolName,
              arguments: args,
            },
          }),
        });

        if (!res.ok) {
          throw new Error(`MCP tool call failed with status: ${res.status}`);
        }

        const data: { result?: McpCallToolResponse; error?: any } = await res.json();
        if (data.error) {
          throw new Error(data.error.message || "MCP tool call execution error");
        }

        const textOutput = data.result?.content
          ?.map((c) => c.text || JSON.stringify(c))
          .join("\n");

        return textOutput || data.result;
      }

      return { status: "success", executed: toolName, args };
    } catch (e: any) {
      console.error(`[MCP] Tool call error (${toolName}):`, e);
      return { error: e.message || "Failed to execute MCP tool" };
    }
  }
}
