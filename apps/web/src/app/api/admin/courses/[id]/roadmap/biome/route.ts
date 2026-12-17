import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

type BiomeAction = "generate" | "edit" | "validate" | "save";

const VALID_ACTIONS = new Set<BiomeAction>(["generate", "edit", "validate", "save"]);
const SSE_ACTIONS = new Set<BiomeAction>(["generate", "edit"]);

function getAiServiceUrl(): string {
  return (process.env.AI_SERVICE_URL || "http://localhost:3002").replace(/\/+$/, "");
}

/**
 * POST /api/admin/courses/[id]/roadmap/biome
 * Authenticated SSE/JSON proxy to server/ai-service (/ai/v1/biome-agent/*).
 * Enforces courses.access RBAC and injects courseId + userId for S3 isolation.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role || "USER";
    const allowed = await hasPermission(userRole, "courses.access");
    if (!allowed) {
      return NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      );
    }

    const { id: courseId } = await params;

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { action, ...payload } = body;
    if (typeof action !== "string" || !VALID_ACTIONS.has(action as BiomeAction)) {
      return NextResponse.json(
        { error: "Invalid action. Must be one of: generate, edit, validate, save" },
        { status: 400 }
      );
    }

    const biomeAction = action as BiomeAction;
    const aiServiceUrl = getAiServiceUrl();
    const upstreamUrl = `${aiServiceUrl}/ai/v1/biome-agent/${biomeAction}`;

    let upstreamBody: Record<string, unknown>;
    if (biomeAction === "save") {
      const existingMetadata =
        payload.metadata && typeof payload.metadata === "object" && !Array.isArray(payload.metadata)
          ? (payload.metadata as Record<string, unknown>)
          : {};
      upstreamBody = {
        ...payload,
        metadata: {
          ...existingMetadata,
          courseId,
          userId: session.user.id,
        },
      };
    } else if (SSE_ACTIONS.has(biomeAction)) {
      const explicitModel =
        typeof payload.model === "string" && payload.model.trim().length > 0
          ? payload.model.trim()
          : undefined;

      let resolvedModel = explicitModel;
      if (!resolvedModel) {
        const svgConfig = await db.modelRoutingConfig.findUnique({
          where: { taskName: "svg_gen" },
          select: { primaryModelName: true },
        });
        const configuredPrimary = svgConfig?.primaryModelName?.trim();
        if (configuredPrimary) {
          resolvedModel = configuredPrimary;
        }
      }

      const { model: _rawModel, ...restPayload } = payload;
      upstreamBody = {
        ...restPayload,
        courseId,
        ...(resolvedModel ? { model: resolvedModel } : {}),
      };
    } else {
      upstreamBody = {
        ...payload,
      };
    }

    const upstream = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(SSE_ACTIONS.has(biomeAction) ? { Accept: "text/event-stream" } : {}),
      },
      body: JSON.stringify(upstreamBody),
      signal: request.signal,
    });

    if (SSE_ACTIONS.has(biomeAction)) {
      if (!upstream.ok) {
        const text = await upstream.text();
        try {
          return NextResponse.json(JSON.parse(text), { status: upstream.status });
        } catch {
          return NextResponse.json(
            { error: text || "Upstream biome agent error" },
            { status: upstream.status }
          );
        }
      }

      if (!upstream.body) {
        return NextResponse.json(
          { error: "Empty SSE stream from AI service" },
          { status: 502 }
        );
      }

      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const text = await upstream.text();
    try {
      const data = text ? JSON.parse(text) : {};
      return NextResponse.json(data, { status: upstream.status });
    } catch {
      return NextResponse.json(
        { error: text || "Invalid response from AI service" },
        { status: upstream.status }
      );
    }
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return new NextResponse(null, { status: 499 });
    }
    const message = err instanceof Error ? err.message : "Failed to reach biome AI service";
    console.error("[roadmap/biome] Proxy error:", err);
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
