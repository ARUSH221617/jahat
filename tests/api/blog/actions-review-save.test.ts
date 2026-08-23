/**
 * @jest-environment node
 */
import { PATCH, POST } from "@/app/api/admin/blog/actions/[id]/route";
import { db } from "@/lib/db";
import { NextRequest } from "next/server";

jest.mock("@/lib/db", () => ({
  db: {
    postAction: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    post: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    scheduledPost: {
      update: jest.fn(),
    },
    setting: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock("@/lib/permissions", () => ({
  hasPermission: jest.fn().mockImplementation((role, perm) => {
    if (role === "ADMIN" || role === "admin") return Promise.resolve(true);
    return Promise.resolve(false);
  }),
}));

describe("Admin Blog Action Review - PATCH & POST", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("PATCH /api/admin/blog/actions/[id]", () => {
    it("should update post action data while keeping status PENDING", async () => {
      const mockPostAction = {
        id: "action-123",
        status: "PENDING",
        action: "CREATE",
        userId: "user-1",
        data: {
          title: "Old Title",
          content: "Old Content",
          slug: "old-title",
        },
      };

      (db.postAction.findUnique as jest.Mock).mockResolvedValue(mockPostAction);
      (db.postAction.update as jest.Mock).mockResolvedValue({
        ...mockPostAction,
        data: {
          title: "New Edited Title",
          content: "Updated Content",
          slug: "new-edited-title",
        },
      });

      const body = {
        title: "New Edited Title",
        content: "Updated Content",
        slug: "new-edited-title",
      };

      const request = new NextRequest(
        "http://localhost/api/admin/blog/actions/action-123",
        {
          method: "PATCH",
          headers: {
            "x-user-role": "ADMIN",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: "action-123" }),
      });

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);

      expect(db.postAction.update).toHaveBeenCalledWith({
        where: { id: "action-123" },
        data: {
          data: expect.objectContaining({
            title: "New Edited Title",
            content: "Updated Content",
            slug: "new-edited-title",
          }),
        },
      });
    });

    it("should return 400 if action is not PENDING", async () => {
      (db.postAction.findUnique as jest.Mock).mockResolvedValue({
        id: "action-123",
        status: "APPROVED",
      });

      const request = new NextRequest(
        "http://localhost/api/admin/blog/actions/action-123",
        {
          method: "PATCH",
          headers: {
            "x-user-role": "ADMIN",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title: "Any Title" }),
        }
      );

      const response = await PATCH(request, {
        params: Promise.resolve({ id: "action-123" }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("POST /api/admin/blog/actions/[id] (APPROVE)", () => {
    it("should publish post with updated review data when approved", async () => {
      const mockPostAction = {
        id: "action-123",
        status: "PENDING",
        action: "CREATE",
        userId: "user-1",
        data: {
          title: "Initial Draft Title",
          content: "Initial Content",
          slug: "initial-draft-title",
        },
      };

      (db.postAction.findUnique as jest.Mock).mockResolvedValue(mockPostAction);
      (db.post.create as jest.Mock).mockResolvedValue({ id: "new-post-id" });
      (db.postAction.update as jest.Mock).mockResolvedValue({
        ...mockPostAction,
        status: "APPROVED",
      });

      const body = {
        action: "APPROVE",
        data: {
          title: "Final Reviewed Title",
          content: "Final Polished Content",
          slug: "final-reviewed-title",
        },
      };

      const request = new NextRequest(
        "http://localhost/api/admin/blog/actions/action-123",
        {
          method: "POST",
          headers: {
            "x-user-role": "ADMIN",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const response = await POST(request, {
        params: Promise.resolve({ id: "action-123" }),
      });

      expect(response.status).toBe(200);
      expect(db.post.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: "Final Reviewed Title",
            content: "Final Polished Content",
            slug: "final-reviewed-title",
            status: "PUBLISHED",
          }),
        })
      );
      expect(db.postAction.update).toHaveBeenCalledWith({
        where: { id: "action-123" },
        data: expect.objectContaining({
          status: "APPROVED",
        }),
      });
    });
  });
});
