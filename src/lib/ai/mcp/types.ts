export interface McpServerConfig {
  id?: string;
  name: string;
  type: "sse" | "stdio" | "http";
  url?: string | null;
  command?: string | null;
  args?: string[] | null;
  env?: Record<string, string> | null;
  headers?: Record<string, string> | null;
  isEnabled?: boolean;
}

export interface McpToolParameter {
  type: string;
  description?: string;
  properties?: Record<string, any>;
  required?: string[];
}

export interface McpToolDefinition {
  name: string;
  description?: string;
  inputSchema?: McpToolParameter;
}

export interface McpListToolsResponse {
  tools: McpToolDefinition[];
}

export interface McpCallToolResponse {
  content: Array<{
    type: "text" | "image" | "resource";
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}
