/** @jest-environment node */

import { NextRequest } from "next/server";
import { POST } from "../route";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { db } from "@/lib/db";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/permissions", () => ({
  hasPermission: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    modelRoutingConfig: {
      findUnique: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
    },
  },
}));

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost:3000/api/admin/courses/c1/roadmap/biome", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/admin/courses/[id]/roadmap/biome", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("returns 401 when unauthenticated", async () => {
    (auth as jest.Mock).mockResolvedValue(null);

    const res = await POST(makeRequest({ action: "generate", prompt: "valley" }), {
      params: Promise.resolve({ id: "c1" }),
    });

    expect(res.status).toBe(401);
  });

  it("returns 403 when user lacks courses.access", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "WRITER" } });
    (hasPermission as jest.Mock).mockResolvedValue(false);

    const res = await POST(makeRequest({ action: "generate", prompt: "valley" }), {
      params: Promise.resolve({ id: "c1" }),
    });

    expect(res.status).toBe(403);
    expect(hasPermission).toHaveBeenCalledWith("WRITER", "courses.access");
  });

  it("forwards explicit model to ai-service without reading or mutating modelRoutingConfig", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "WRITER" } });
    (hasPermission as jest.Mock).mockResolvedValue(true);

    const sseStream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("event: done\ndata: {}\n\n"));
        controller.close();
      },
    });
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseStream,
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await POST(
      makeRequest({
        action: "generate",
        prompt: "coastal valley",
        model: "anthropic/claude-sonnet-4",
      }),
      { params: Promise.resolve({ id: "c1" }) }
    );

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const upstreamBody = JSON.parse(init.body);
    expect(upstreamBody.model).toBe("anthropic/claude-sonnet-4");
    expect(upstreamBody.courseId).toBe("c1");
    expect(db.modelRoutingConfig.findUnique).not.toHaveBeenCalled();
    expect(db.modelRoutingConfig.update).not.toHaveBeenCalled();
  });

  it("resolves svg_gen.primaryModelName when model is omitted", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "ADMIN" } });
    (hasPermission as jest.Mock).mockResolvedValue(true);
    (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
      primaryModelName: "google/gemini-2.5-pro",
    });

    const sseStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseStream,
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await POST(
      makeRequest({ action: "edit", prompt: "darken sky", svg: "<svg/>" }),
      { params: Promise.resolve({ id: "c1" }) }
    );

    expect(res.status).toBe(200);
    expect(db.modelRoutingConfig.findUnique).toHaveBeenCalledWith({
      where: { taskName: "svg_gen" },
      select: { primaryModelName: true },
    });
    const upstreamBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(upstreamBody.model).toBe("google/gemini-2.5-pro");
  });

  it("omits model when both payload.model and svg_gen are empty", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "ADMIN" } });
    (hasPermission as jest.Mock).mockResolvedValue(true);
    (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue(null);

    const sseStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseStream,
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await POST(
      makeRequest({ action: "generate", prompt: "desert", model: "  " }),
      { params: Promise.resolve({ id: "c1" }) }
    );

    expect(res.status).toBe(200);
    const upstreamBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect("model" in upstreamBody).toBe(false);
  });
});
