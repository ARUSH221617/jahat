/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const mockAuth = jest.fn();
jest.mock("@/lib/auth", () => ({
  auth: (...args: any[]) => mockAuth(...args),
}));

const mockRunBlogTask = jest.fn();
jest.mock("@/lib/ai/task-router", () => ({
  runBlogTask: (...args: any[]) => mockRunBlogTask(...args),
}));

import { POST } from "@/app/api/admin/presets/test/route";

describe("Admin Presets Test API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 if unauthorized", async () => {
    mockAuth.mockResolvedValue(null);

    const req = new NextRequest("http://localhost:3000/api/admin/presets/test", {
      method: "POST",
      body: JSON.stringify({ prompt: "Hello {{topic}}" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 if prompt is missing", async () => {
    mockAuth.mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } });

    const req = new NextRequest("http://localhost:3000/api/admin/presets/test", {
      method: "POST",
      body: JSON.stringify({}),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("replaces variables and executes prompt test", async () => {
    mockAuth.mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } });
    mockRunBlogTask.mockResolvedValue("Generated blog content preview");

    const req = new NextRequest("http://localhost:3000/api/admin/presets/test", {
      method: "POST",
      body: JSON.stringify({
        prompt: "Write about {{topic}} for {{audience}}",
        variables: { topic: "Next.js", audience: "Developers" },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.compiledPrompt).toBe("Write about Next.js for Developers");
    expect(data.output).toBe("Generated blog content preview");
    expect(mockRunBlogTask).toHaveBeenCalledWith(
      "content_expansion",
      "Write about Next.js for Developers",
      expect.any(String)
    );
  });
});
