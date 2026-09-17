/**
 * @jest-environment node
 */

import { GET, POST } from "@/app/api/comments/[id]/vote/route";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    comment: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  },
}));

describe("/api/comments/[id]/vote Route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/comments/[id]/vote", () => {
    it("returns vote counts and null userVote when not authenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      (db.$queryRaw as jest.Mock).mockResolvedValueOnce([
        { commentId: "comm-1", likes: 10, dislikes: 2 },
      ]);

      const req = new NextRequest("http://localhost:3000/api/comments/comm-1/vote");
      const res = await GET(req, { params: Promise.resolve({ id: "comm-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.likes).toBe(10);
      expect(data.dislikes).toBe(2);
      expect(data.userVote).toBeNull();
    });

    it("returns current userVote when authenticated", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1" },
      });
      (db.$queryRaw as jest.Mock)
        .mockResolvedValueOnce([
          { commentId: "comm-1", likes: 5, dislikes: 1 },
        ])
        .mockResolvedValueOnce([
          { commentId: "comm-1", type: "LIKE" },
        ]);

      const req = new NextRequest("http://localhost:3000/api/comments/comm-1/vote");
      const res = await GET(req, { params: Promise.resolve({ id: "comm-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.likes).toBe(5);
      expect(data.dislikes).toBe(1);
      expect(data.userVote).toBe("LIKE");
    });
  });

  describe("POST /api/comments/[id]/vote", () => {
    it("returns 401 when unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost:3000/api/comments/comm-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "comm-1" }) });

      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toContain("حساب کاربری");
    });

    it("returns 404 when comment does not exist", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1" },
      });
      (db.comment.findUnique as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost:3000/api/comments/invalid-id/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "invalid-id" }) });

      expect(res.status).toBe(404);
    });

    it("creates a LIKE vote when user had not voted yet", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1" },
      });
      (db.comment.findUnique as jest.Mock).mockResolvedValue({ id: "comm-1" });
      // No existing vote
      (db.$queryRaw as jest.Mock)
        .mockResolvedValueOnce([]) // existing vote check
        .mockResolvedValueOnce([{ likes: 1, dislikes: 0 }]); // updated counts

      (db.$executeRaw as jest.Mock).mockResolvedValue(1);

      const req = new NextRequest("http://localhost:3000/api/comments/comm-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "comm-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.likes).toBe(1);
      expect(data.dislikes).toBe(0);
      expect(data.userVote).toBe("LIKE");
      expect(db.$executeRaw).toHaveBeenCalled();
    });

    it("toggles off vote when user submits same vote type again", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1" },
      });
      (db.comment.findUnique as jest.Mock).mockResolvedValue({ id: "comm-1" });
      // Existing vote is LIKE
      (db.$queryRaw as jest.Mock)
        .mockResolvedValueOnce([{ id: "v1", type: "LIKE" }])
        .mockResolvedValueOnce([{ likes: 0, dislikes: 0 }]);

      (db.$executeRaw as jest.Mock).mockResolvedValue(1);

      const req = new NextRequest("http://localhost:3000/api/comments/comm-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "comm-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.userVote).toBeNull();
      expect(data.likes).toBe(0);
    });

    it("switches vote from LIKE to DISLIKE", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1" },
      });
      (db.comment.findUnique as jest.Mock).mockResolvedValue({ id: "comm-1" });
      // Existing vote is LIKE, changing to DISLIKE
      (db.$queryRaw as jest.Mock)
        .mockResolvedValueOnce([{ id: "v1", type: "LIKE" }])
        .mockResolvedValueOnce([{ likes: 0, dislikes: 1 }]);

      (db.$executeRaw as jest.Mock).mockResolvedValue(1);

      const req = new NextRequest("http://localhost:3000/api/comments/comm-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "DISLIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "comm-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.userVote).toBe("DISLIKE");
      expect(data.dislikes).toBe(1);
      expect(data.likes).toBe(0);
    });
  });
});
