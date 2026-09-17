/**
 * @jest-environment node
 */

import { GET, POST } from "@/app/api/comments/route";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: jest.fn(),
    },
    course: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    courseLesson: {
      findUnique: jest.fn(),
    },
    courseChapter: {
      findUnique: jest.fn(),
    },
    order: {
      findFirst: jest.fn(),
    },
    comment: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));

describe("/api/comments Route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/comments", () => {
    it("allows public viewing of course page comments without session", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      (db.comment.findMany as jest.Mock).mockResolvedValue([
        {
          id: "c1",
          content: "عالی بود",
          type: "course",
          connectId: "course-123",
          parentId: null,
          status: "APPROVED",
          user: { id: "u1", name: "علی", role: "USER" },
          replies: [],
        },
      ]);

      const req = new NextRequest(
        "http://localhost:3000/api/comments?type=course&connectId=course-123"
      );
      const res = await GET(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveLength(1);
      expect(data[0].content).toBe("عالی بود");
    });

    it("blocks unauthenticated users from accessing learning comments", async () => {
      (auth as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest(
        "http://localhost:3000/api/comments?type=learning&connectId=course-123"
      );
      const res = await GET(req);

      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toContain("وارد حساب کاربری خود شوید");
    });

    it("blocks users who have not bought the course from reading learning comments", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-buyer", role: "USER" },
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "user-buyer",
        role: "USER",
      });
      (db.course.findUnique as jest.Mock).mockResolvedValue({
        id: "course-123",
        productId: "prod-123",
        instructorId: "inst-999",
      });
      (db.order.findFirst as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest(
        "http://localhost:3000/api/comments?type=learning&connectId=course-123"
      );
      const res = await GET(req);

      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.error).toContain("تنها برای دانشجویان خریدار دوره");
    });

    it("allows enrolled students who bought the course to read learning comments", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-buyer", role: "USER" },
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "user-buyer",
        role: "USER",
      });
      (db.course.findUnique as jest.Mock).mockResolvedValue({
        id: "course-123",
        productId: "prod-123",
        instructorId: "inst-999",
      });
      (db.order.findFirst as jest.Mock).mockResolvedValue({ id: "order-1" });
      (db.comment.findMany as jest.Mock).mockResolvedValue([
        {
          id: "learn-comm-1",
          content: "سوال در مورد حل معادله",
          type: "learning",
          connectId: "course-123",
          parentId: null,
          status: "APPROVED",
          user: { id: "user-buyer", name: "سارا", role: "USER" },
          replies: [],
        },
      ]);

      const req = new NextRequest(
        "http://localhost:3000/api/comments?type=learning&connectId=course-123"
      );
      const res = await GET(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveLength(1);
      expect(data[0].id).toBe("learn-comm-1");
    });
  });

  describe("POST /api/comments", () => {
    it("returns 401 when posting a comment without session", async () => {
      (auth as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost:3000/api/comments", {
        method: "POST",
        body: JSON.stringify({
          content: "سلام",
          type: "learning",
          connectId: "course-123",
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(401);
    });

    it("prevents non-buyer from posting comments in learning system", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-random", role: "USER" },
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "user-random",
        role: "USER",
      });
      (db.course.findUnique as jest.Mock).mockResolvedValue({
        id: "course-123",
        productId: "prod-123",
        instructorId: "inst-1",
      });
      (db.order.findFirst as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost:3000/api/comments", {
        method: "POST",
        body: JSON.stringify({
          content: "من این دوره را نخریده‌ام",
          type: "learning",
          connectId: "course-123",
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.error).toContain("تنها برای دانشجویانی که این دوره را خریداری کرده‌اند");
      expect(db.comment.create).not.toHaveBeenCalled();
    });

    it("auto-approves comment when enrolled student posts in learning system", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "student-1", role: "USER" },
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "student-1",
        role: "USER",
      });
      (db.course.findUnique as jest.Mock).mockResolvedValue({
        id: "course-123",
        productId: "prod-123",
        instructorId: "inst-1",
      });
      (db.order.findFirst as jest.Mock).mockResolvedValue({ id: "order-success" });
      (db.comment.create as jest.Mock).mockImplementation(({ data }) => ({
        id: "new-comment-1",
        ...data,
        createdAt: new Date(),
        user: { id: "student-1", name: "دانشجو", role: "USER" },
      }));

      const req = new NextRequest("http://localhost:3000/api/comments", {
        method: "POST",
        body: JSON.stringify({
          content: "استاد این مبحث عالی بود",
          type: "learning",
          connectId: "course-123",
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(201);
      const created = await res.json();
      expect(created.status).toBe("APPROVED");
      expect(created.type).toBe("learning");
      expect(db.comment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: "APPROVED",
            type: "learning",
            connectId: "course-123",
            userId: "student-1",
          }),
        })
      );
    });

    it("allows instructor to post reply in learning system", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "inst-1", role: "USER" },
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "inst-1",
        role: "USER",
      });
      (db.course.findUnique as jest.Mock).mockResolvedValue({
        id: "course-123",
        productId: "prod-123",
        instructorId: "inst-1",
      });
      (db.comment.findUnique as jest.Mock).mockResolvedValue({
        id: "parent-comm",
        type: "learning",
        connectId: "course-123",
      });
      (db.comment.create as jest.Mock).mockImplementation(({ data }) => ({
        id: "reply-1",
        ...data,
        createdAt: new Date(),
        user: { id: "inst-1", name: "مدرس دوره", role: "USER" },
      }));

      const req = new NextRequest("http://localhost:3000/api/comments", {
        method: "POST",
        body: JSON.stringify({
          content: "موفق باشی دانش‌آموز گرامی",
          type: "learning",
          connectId: "course-123",
          parentId: "parent-comm",
        }),
      });
      const res = await POST(req);

      expect(res.status).toBe(201);
      const created = await res.json();
      expect(created.parentId).toBe("parent-comm");
      expect(created.status).toBe("APPROVED");
    });
  });
});
