/** @jest-environment node */
import { GET, POST } from "@/app/api/admin/courses/[id]/roadmap/route";
import { PATCH as patchPublish } from "@/app/api/admin/courses/[id]/roadmap/publish/route";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/permissions", () => ({ hasPermission: jest.fn() }));
jest.mock("@/lib/api", () => ({ coreApiFetch: jest.fn() }));

function makeRequest(body?: unknown) {
  return {
    json: async () => body,
  } as any;
}

describe("Roadmap Admin BFF API Handlers", () => {
  const mockId = "course-123";
  const routeParams = { params: Promise.resolve({ id: mockId }) };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    (auth as jest.Mock).mockResolvedValue(null);
    const res = await GET(makeRequest(), routeParams);
    expect(res.status).toBe(401);
  });

  it("returns 403 when lacking courses.access permission", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "USER" } });
    (hasPermission as jest.Mock).mockResolvedValue(false);
    const res = await GET(makeRequest(), routeParams);
    expect(res.status).toBe(403);
  });

  it("returns 400 when core-api detects a cycle on POST", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "ADMIN" } });
    (hasPermission as jest.Mock).mockResolvedValue(true);
    (coreApiFetch as jest.Mock).mockRejectedValue({
      status: 400,
      data: { error: "CYCLIC_DEPENDENCY_DETECTED", cycle: ["n1", "n2"] },
    });

    const res = await POST(makeRequest({ nodes: [] }), routeParams);
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error).toBe("CYCLIC_DEPENDENCY_DETECTED");
    expect(body.cycle).toEqual(["n1", "n2"]);
  });

  it("returns 400 when publishing an empty roadmap", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "u1", role: "ADMIN" } });
    (hasPermission as jest.Mock).mockResolvedValue(true);
    (coreApiFetch as jest.Mock).mockRejectedValue({
      status: 400,
      data: { error: "EMPTY_ROADMAP" },
    });

    const res = await patchPublish(makeRequest({ isPublished: true }), routeParams);
    expect(res.status).toBe(400);
  });
});
