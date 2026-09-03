/**
 * @jest-environment node
 */

import { GET } from "@/app/api/admin/search/route";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";

// Mock auth & db
jest.mock("@/lib/auth", () => ({
  auth: jest.fn().mockResolvedValue({
    user: { id: "admin-1", role: "ADMIN" },
  }),
}));

jest.mock("@/lib/db", () => ({
  db: {
    post: { findMany: jest.fn() },
    product: { findMany: jest.fn() },
    user: { findMany: jest.fn() },
    contentCategory: { findMany: jest.fn() },
    exam: { findMany: jest.fn() },
    coupon: { findMany: jest.fn() },
  },
}));

describe("Admin Search API (/api/admin/search)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 if user is not authorized", async () => {
    const { auth } = require("@/lib/auth");
    auth.mockResolvedValueOnce(null);

    const req = new NextRequest("http://localhost:3000/api/admin/search?q=test");
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns empty arrays if query is empty", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/search?q=", {
      headers: { "x-user-role": "ADMIN" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.posts).toEqual([]);
    expect(data.products).toEqual([]);
  });

  it("searches across models and formats results", async () => {
    (db.post.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: "p1",
        title: "آموزش هوش مصنوعی",
        slug: "ai-tutorial",
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    ]);
    (db.product.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: "prod1",
        title: "دوره جامع نکست‌جی‌اس",
        slug: "nextjs-course",
        type: "COURSE",
        price: 500000,
        thumbnail: "/thumb.png",
        courses: [{ id: "c1" }],
        books: [],
        podcasts: [],
      },
    ]);
    (db.user.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: "u1",
        name: "رضا محمدی",
        mobile: "09120000000",
        role: "STUDENT",
        avatar: null,
      },
    ]);
    (db.contentCategory.findMany as jest.Mock).mockResolvedValueOnce([]);
    (db.exam.findMany as jest.Mock).mockResolvedValueOnce([]);
    (db.coupon.findMany as jest.Mock).mockResolvedValueOnce([]);

    const req = new NextRequest("http://localhost:3000/api/admin/search?q=آموزش", {
      headers: { "x-user-role": "ADMIN" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.posts).toHaveLength(1);
    expect(data.posts[0].title).toBe("آموزش هوش مصنوعی");
    expect(data.posts[0].href).toBe("/admin/blog/p1/edit");

    expect(data.products).toHaveLength(1);
    expect(data.products[0].title).toBe("دوره جامع نکست‌جی‌اس");
    expect(data.products[0].href).toBe("/admin/courses/c1/edit");

    expect(data.users).toHaveLength(1);
    expect(data.users[0].title).toBe("رضا محمدی");
  });
});
