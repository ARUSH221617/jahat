/**
 * @jest-environment node
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    mediaAction: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    course: { findMany: jest.fn().mockResolvedValue([]) },
    book: { findMany: jest.fn().mockResolvedValue([]) },
    testimonial: { findMany: jest.fn().mockResolvedValue([]) },
    contact: { findMany: jest.fn().mockResolvedValue([]) },
    post: { findMany: jest.fn().mockResolvedValue([]) },
    podcast: { findMany: jest.fn().mockResolvedValue([]) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    notification: { findMany: jest.fn().mockResolvedValue([]) },
    courseLesson: { findMany: jest.fn().mockResolvedValue([]) },
    product: { findMany: jest.fn().mockResolvedValue([]) },
    mediaAsset: { findMany: jest.fn().mockResolvedValue([]) },
    postAction: { findMany: jest.fn().mockResolvedValue([]) },
    setting: { findMany: jest.fn().mockResolvedValue([]) },
    comment: { findMany: jest.fn().mockResolvedValue([]) },
  },
}));

jest.mock("@/lib/s3-storage", () => ({
  s3List: jest.fn(),
  s3Delete: jest.fn().mockResolvedValue(undefined),
  s3Put: jest.fn().mockResolvedValue({ url: "/api/media/new-file.jpg" }),
  s3Get: jest.fn().mockResolvedValue({ Body: Buffer.from("test") }),
  getKeyFromUrl: jest.fn((url: string) => url.replace("/api/media/", "")),
}));

jest.mock("@/lib/permissions", () => {
  const actual = jest.requireActual("@/lib/permissions");
  return {
    ...actual,
    hasPermission: jest.fn(),
  };
});

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { s3List, s3Delete } from "@/lib/s3-storage";
import { hasPermission } from "@/lib/permissions";
import { GET as getMediaList, DELETE as deleteMediaFromMediaRoute } from "@/app/api/admin/media/route";
import { DELETE as deleteMediaDirect } from "@/app/api/admin/media/actions/route";
import { GET as getMediaRequests, POST as createMediaRequest } from "@/app/api/admin/media/requests/route";
import { POST as approveMediaRequest } from "@/app/api/admin/media/requests/[id]/approve/route";
import { POST as rejectMediaRequest } from "@/app/api/admin/media/requests/[id]/reject/route";
import { NextRequest } from "next/server";

describe("Media Scoping, Permissions, and Approval Requests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Media List Scoping (GET /api/admin/media)", () => {
    it("scopes media listing to user's prefix when user lacks media.viewAll (Writer)", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "writer-user-123", role: "WRITER" },
      });
      (hasPermission as jest.Mock).mockImplementation((role, perm) => {
        if (perm === "media.viewAll") return Promise.resolve(false);
        if (perm === "media.access") return Promise.resolve(true);
        return Promise.resolve(false);
      });

      (s3List as jest.Mock).mockResolvedValue({
        blobs: [
          { url: "/api/media/writer-user-123/img1.jpg", pathname: "writer-user-123/img1.jpg", size: 100 },
          { url: "/api/media/admin-user/img2.jpg", pathname: "admin-user/img2.jpg", size: 200 },
        ],
        hasMore: false,
      });

      const req = new NextRequest("http://localhost:3000/api/admin/media");
      const res = await getMediaList(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(s3List).toHaveBeenCalledWith(
        expect.objectContaining({ prefix: "writer-user-123/" })
      );
      // Strictly filtered to only writer's own files
      expect(data.blobs.length).toBe(1);
      expect(data.blobs[0].pathname).toBe("writer-user-123/img1.jpg");
      expect(data.permissions.canViewAll).toBe(false);
    });

    it("allows full media listing when user is ADMIN", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (s3List as jest.Mock).mockResolvedValue({
        blobs: [
          { url: "/api/media/writer-1/img1.jpg", pathname: "writer-1/img1.jpg", size: 100 },
          { url: "/api/media/writer-2/img2.jpg", pathname: "writer-2/img2.jpg", size: 200 },
        ],
        hasMore: false,
      });

      const req = new NextRequest("http://localhost:3000/api/admin/media");
      const res = await getMediaList(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(s3List).toHaveBeenCalledWith(
        expect.objectContaining({ prefix: undefined })
      );
      expect(data.blobs.length).toBe(2);
      expect(data.permissions.canViewAll).toBe(true);
      expect(data.stats).toBeDefined();
      expect(data.stats.totalCount).toBe(2);
    });

    it("handles S3 failure gracefully without crashing with 500", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      // Simulate S3 connection error / timeout
      (s3List as jest.Mock).mockRejectedValue(new Error("Connection refused to S3 endpoint"));

      const req = new NextRequest("http://localhost:3000/api/admin/media");
      const res = await getMediaList(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.s3Error).toContain("Connection refused to S3 endpoint");
      expect(data.blobs).toBeDefined();
      expect(Array.isArray(data.blobs)).toBe(true);
      expect(data.stats).toBeDefined();
    });
  });

  describe("Direct Delete on /api/admin/media (DELETE /api/admin/media)", () => {
    it("allows single and bulk deletion on /api/admin/media for ADMIN", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      // Single delete
      const singleReq = new NextRequest("http://localhost:3000/api/admin/media", {
        method: "DELETE",
        body: JSON.stringify({ url: "/api/media/test.jpg" }),
      });
      const singleRes = await deleteMediaFromMediaRoute(singleReq);
      expect(singleRes.status).toBe(200);
      expect(s3Delete).toHaveBeenCalledWith("/api/media/test.jpg");

      // Bulk delete
      const bulkReq = new NextRequest("http://localhost:3000/api/admin/media", {
        method: "DELETE",
        body: JSON.stringify({ urls: ["/api/media/test1.jpg", "/api/media/test2.jpg"] }),
      });
      const bulkRes = await deleteMediaFromMediaRoute(bulkReq);
      expect(bulkRes.status).toBe(200);
      expect(s3Delete).toHaveBeenCalledWith("/api/media/test1.jpg");
      expect(s3Delete).toHaveBeenCalledWith("/api/media/test2.jpg");
    });
  });

  describe("Direct Delete Restrictions (DELETE /api/admin/media/actions)", () => {
    it("blocks direct deletion for roles without media.deleteDirect", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "writer-1", role: "WRITER" },
      });
      (hasPermission as jest.Mock).mockImplementation((role, perm) => {
        if (perm === "media.deleteDirect") return Promise.resolve(false);
        return Promise.resolve(false);
      });

      const req = new Request("http://localhost:3000/api/admin/media/actions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "/api/media/writer-1/img1.jpg" }),
      });

      const res = await deleteMediaDirect(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.requiresApproval).toBe(true);
      expect(s3Delete).not.toHaveBeenCalled();
    });

    it("allows direct deletion for ADMIN role", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      const req = new Request("http://localhost:3000/api/admin/media/actions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "/api/media/admin-1/img1.jpg" }),
      });

      const res = await deleteMediaDirect(req);
      expect(res.status).toBe(200);
      expect(s3Delete).toHaveBeenCalledWith("/api/media/admin-1/img1.jpg");
    });
  });

  describe("Media Approval Requests Flow", () => {
    it("allows writers to submit a media deletion request", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "writer-1", role: "WRITER" },
      });
      (hasPermission as jest.Mock).mockResolvedValue(true);
      (db.mediaAction.create as jest.Mock).mockResolvedValue({
        id: "req-1",
        mediaUrl: "/api/media/writer-1/sample.jpg",
        action: "DELETE",
        status: "PENDING",
        userId: "writer-1",
      });

      const req = new NextRequest("http://localhost:3000/api/admin/media/requests", {
        method: "POST",
        body: JSON.stringify({
          mediaUrl: "/api/media/writer-1/sample.jpg",
          action: "DELETE",
          reason: "این عکس قدیمی شده است",
        }),
      });

      const res = await createMediaRequest(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(db.mediaAction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: "DELETE",
            userId: "writer-1",
            status: "PENDING",
          }),
        })
      );
    });

    it("allows reviewer/admin to approve and execute a deletion request", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });
      (db.mediaAction.findUnique as jest.Mock).mockResolvedValue({
        id: "req-1",
        mediaUrl: "/api/media/writer-1/sample.jpg",
        action: "DELETE",
        status: "PENDING",
      });
      (db.mediaAction.update as jest.Mock).mockResolvedValue({
        id: "req-1",
        status: "APPROVED",
      });

      const req = new NextRequest("http://localhost:3000/api/admin/media/requests/req-1/approve", {
        method: "POST",
        body: JSON.stringify({}),
      });

      const res = await approveMediaRequest(req, { params: Promise.resolve({ id: "req-1" }) });
      expect(res.status).toBe(200);
      expect(s3Delete).toHaveBeenCalledWith("/api/media/writer-1/sample.jpg");
      expect(db.mediaAction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "req-1" },
          data: expect.objectContaining({ status: "APPROVED", reviewerId: "admin-1" }),
        })
      );
    });

    it("allows reviewer/admin to reject a request with note", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });
      (db.mediaAction.findUnique as jest.Mock).mockResolvedValue({
        id: "req-2",
        mediaUrl: "/api/media/writer-1/sample.jpg",
        action: "DELETE",
        status: "PENDING",
      });
      (db.mediaAction.update as jest.Mock).mockResolvedValue({
        id: "req-2",
        status: "REJECTED",
      });

      const req = new NextRequest("http://localhost:3000/api/admin/media/requests/req-2/reject", {
        method: "POST",
        body: JSON.stringify({ note: "فایل در دوره اصلی کاربرد دارد" }),
      });

      const res = await rejectMediaRequest(req, { params: Promise.resolve({ id: "req-2" }) });
      expect(res.status).toBe(200);
      expect(s3Delete).not.toHaveBeenCalled();
      expect(db.mediaAction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "req-2" },
          data: expect.objectContaining({
            status: "REJECTED",
            reviewerId: "admin-1",
            reviewNote: "فایل در دوره اصلی کاربرد دارد",
          }),
        })
      );
    });
  });
});
