import { handleTokenRequest } from "@/lib/mcp/oauth-handler";

export async function POST(req: Request) {
  return handleTokenRequest(req);
}
