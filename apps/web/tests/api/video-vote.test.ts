/**
 * @jest-environment node
 */

import { GET, POST } from "@/app/api/lessons/[id]/vote/route";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    courseLesson: {
      findUnique: jest.fn(),
    },
    videoVote: {
      count: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}));

describe("/api/lessons/[id]/vote Route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/lessons/[id]/vote", () => {
    it("returns vote counts and null userVote when not authenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      (db.videoVote.count as jest.Mock)
        .mockResolvedValueOnce(42) // likes
        .mockResolvedValueOnce(3); // dislikes

      const req = new NextRequest("http://localhost:3000/api/lessons/les-1/vote");
      const res = await GET(req, { params: Promise.resolve({ id: "les-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.likes).toBe(42);
      expect(data.dislikes).toBe(3);
      expect(data.userVote).toBeNull();
    });

    it("returns current userVote when authenticated", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1" },
      });
      (db.videoVote.count as jest.Mock)
        .mockResolvedValueOnce(15) // likes
        .mockResolvedValueOnce(0); // dislikes
      (db.videoVote.findUnique as jest.Mock).mockResolvedValue({
        type: "LIKE",
      });

      const req = new NextRequest("http://localhost:3000/api/lessons/les-1/vote");
      const res = await GET(req, { params: Promise.resolve({ id: "les-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.likes).toBe(15);
      expect(data.userVote).toBe("LIKE");
    });
  });

  describe("POST /api/lessons/[id]/vote", () => {
    it("returns 401 when unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost:3000/api/lessons/les-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "les-1" }) });

      expect(res.status).toBe(401);
    });

    it("returns 404 if lesson does not exist", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user-1" } });
      (db.courseLesson.findUnique as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost:3000/api/lessons/les-none/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "les-none" }) });

      expect(res.status).toBe(404);
    });

    it("creates a LIKE vote when user likes a video lesson", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user-1" } });
      (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({ id: "les-1" });
      (db.videoVote.findUnique as jest.Mock).mockResolvedValue(null); // no prior vote
      (db.videoVote.upsert as jest.Mock).mockResolvedValue({
        id: "vote-1",
        userId: "user-1",
        lessonId: "les-1",
        type: "LIKE",
      });
      (db.videoVote.count as jest.Mock)
        .mockResolvedValueOnce(1) // likes
        .mockResolvedValueOnce(0); // dislikes

      const req = new NextRequest("http://localhost:3000/api/lessons/les-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "les-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.userVote).toBe("LIKE");
      expect(data.likes).toBe(1);
      expect(db.videoVote.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId_lessonId: { userId: "user-1", lessonId: "les-1" },
          },
          create: expect.objectContaining({
            userId: "user-1",
            lessonId: "les-1",
            type: "LIKE",
          }),
        })
      );
    });

    it("unlikes / toggles off when user likes again", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user-1" } });
      (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({ id: "les-1" });
      (db.videoVote.findUnique as jest.Mock).mockResolvedValue({
        id: "vote-1",
        userId: "user-1",
        lessonId: "les-1",
        type: "LIKE",
      }); // already liked
      (db.videoVote.delete as jest.Mock).mockResolvedValue({});
      (db.videoVote.count as jest.Mock)
        .mockResolvedValueOnce(0) // likes after delete
        .mockResolvedValueOnce(0); // dislikes

      const req = new NextRequest("http://localhost:3000/api/lessons/les-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "LIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "les-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.userVote).toBeNull();
      expect(db.videoVote.delete).toHaveBeenCalledWith({
        where: {
          userId_lessonId: { userId: "user-1", lessonId: "les-1" },
        },
      });
    });

    it("handles explicit UNLIKE type", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user-1" } });
      (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({ id: "les-1" });
      (db.videoVote.findUnique as jest.Mock).mockResolvedValue({
        id: "vote-1",
        userId: "user-1",
        lessonId: "les-1",
        type: "LIKE",
      });
      (db.videoVote.delete as jest.Mock).mockResolvedValue({});
      (db.videoVote.count as jest.Mock)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);

      const req = new NextRequest("http://localhost:3000/api/lessons/les-1/vote", {
        method: "POST",
        body: JSON.stringify({ type: "UNLIKE" }),
      });
      const res = await POST(req, { params: Promise.resolve({ id: "les-1" }) });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.userVote).toBeNull();
      expect(db.videoVote.delete).toHaveBeenCalled();
    });
  });
});
