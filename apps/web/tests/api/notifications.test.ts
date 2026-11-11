/**
 * @jest-environment node
 */
import { GET as getNotifications } from "@/app/api/notifications/route";
import { POST as markAllRead } from "@/app/api/notifications/read-all/route";
import { POST as markOneRead } from "@/app/api/notifications/[id]/read/route";
import { POST as saveSubscription, DELETE as deleteSubscription } from "@/app/api/save-subscription/route";
import { POST as triggerNotification } from "@/app/api/trigger-notification/route";
import { GET as getAdminNotifications, POST as triggerAdminNotification, DELETE as deleteAdminNotification } from "@/app/api/admin/notifications/route";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { notificationQueue } from "@/lib/queue/queue";
import { NextRequest } from "next/server";

// Mock DB
jest.mock("@/lib/db", () => ({
  db: {
    notification: {
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    pushSubscription: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}));

// Mock Auth
jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

// Mock Redis and rate-limit
jest.mock("@/lib/redis", () => ({
  redis: {
    multi: jest.fn().mockReturnValue({
      zRemRangeByScore: jest.fn(),
      zAdd: jest.fn(),
      zCard: jest.fn(),
      expire: jest.fn(),
      exec: jest.fn().mockResolvedValue([0, 1, 1, true]), // mock request count = 1 (success)
    }),
  },
  bullMqConnection: {},
}));

// Mock BullMQ queue
jest.mock("@/lib/queue/queue", () => ({
  notificationQueue: {
    add: jest.fn().mockResolvedValue({ id: "mock-job-id" }),
  },
}));

describe("Notification API Endpoints", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/notifications", () => {
    it("should return notifications list and unread count for authenticated users", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-123", role: "USER" },
      });

      const mockNotifications = [
        { id: "1", title: "Test 1", body: "Body 1", read: false, createdAt: new Date() },
      ];
      (db.notification.findMany as jest.Mock).mockResolvedValue(mockNotifications);
      (db.notification.count as jest.Mock).mockResolvedValue(1);

      const req = new NextRequest("http://localhost/api/notifications");
      const res = await getNotifications(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.notifications).toHaveLength(1);
      expect(data.unreadCount).toBe(1);
      expect(db.notification.findMany).toHaveBeenCalledWith({
        where: { userId: "user-123" },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
    });

    it("should return 401 if unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);

      const req = new NextRequest("http://localhost/api/notifications");
      const res = await getNotifications(req);
      expect(res.status).toBe(401);
    });
  });

  describe("POST /api/notifications/read-all", () => {
    it("should mark all unread notifications read", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-123" },
      });
      (db.notification.updateMany as jest.Mock).mockResolvedValue({ count: 5 });

      const req = new NextRequest("http://localhost/api/notifications/read-all", { method: "POST" });
      const res = await markAllRead(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.count).toBe(5);
      expect(db.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: "user-123", read: false },
        data: { read: true },
      });
    });
  });

  describe("POST /api/notifications/[id]/read", () => {
    it("should mark a specific notification read", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-123" },
      });
      (db.notification.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

      const req = new NextRequest("http://localhost/api/notifications/notif-123/read", { method: "POST" });
      const res = await markOneRead(req, { params: Promise.resolve({ id: "notif-123" }) });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.count).toBe(1);
      expect(db.notification.updateMany).toHaveBeenCalledWith({
        where: { id: "notif-123", userId: "user-123" },
        data: { read: true },
      });
    });
  });

  describe("POST /api/save-subscription", () => {
    it("should save a valid subscription payload", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-123" },
      });
      (db.pushSubscription.upsert as jest.Mock).mockResolvedValue({ id: "sub-1" });

      const req = new NextRequest("http://localhost/api/save-subscription", {
        method: "POST",
        body: JSON.stringify({
          endpoint: "https://updates.push.services.mozilla.com/push/v1/abc",
          keys: { p256dh: "key1", auth: "auth1" },
        }),
      });

      const res = await saveSubscription(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(db.pushSubscription.upsert).toHaveBeenCalledWith({
        where: { endpoint: "https://updates.push.services.mozilla.com/push/v1/abc" },
        update: {
          userId: "user-123",
          keys: { p256dh: "key1", auth: "auth1" },
        },
        create: {
          userId: "user-123",
          endpoint: "https://updates.push.services.mozilla.com/push/v1/abc",
          keys: { p256dh: "key1", auth: "auth1" },
        },
      });
    });
  });

  describe("POST /api/trigger-notification", () => {
    it("should allow user to trigger notification for themselves", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-123", role: "USER" },
      });

      const req = new NextRequest("http://localhost/api/trigger-notification", {
        method: "POST",
        body: JSON.stringify({
          userId: "user-123",
          type: "BOTH",
          title: "Hello",
          body: "World",
        }),
      });

      const res = await triggerNotification(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.jobId).toBe("mock-job-id");
      expect(notificationQueue.add).toHaveBeenCalledWith("send-notification", {
        userId: "user-123",
        type: "BOTH",
        title: "Hello",
        body: "World",
        url: undefined,
      });
    });

    it("should prevent standard users from triggering notifications for other users", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-123", role: "USER" },
      });

      const req = new NextRequest("http://localhost/api/trigger-notification", {
        method: "POST",
        body: JSON.stringify({
          userId: "user-other",
          type: "BOTH",
          title: "Hello",
          body: "World",
        }),
      });

      const res = await triggerNotification(req);
      expect(res.status).toBe(403);
    });

    it("should allow admin users to trigger notifications for other users", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-123", role: "ADMIN" },
      });

      const req = new NextRequest("http://localhost/api/trigger-notification", {
        method: "POST",
        body: JSON.stringify({
          userId: "user-other",
          type: "BOTH",
          title: "Hello",
          body: "World",
        }),
      });

      const res = await triggerNotification(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });

  describe("Admin Notifications Route Handlers", () => {
    describe("GET /api/admin/notifications", () => {
      it("should deny standard users", async () => {
        (auth as jest.Mock).mockResolvedValue({
          user: { id: "user-123", role: "USER" },
        });

        const req = new NextRequest("http://localhost/api/admin/notifications");
        const res = await getAdminNotifications(req);
        expect(res.status).toBe(401);
      });

      it("should allow admins to fetch logs", async () => {
        (auth as jest.Mock).mockResolvedValue({
          user: { id: "admin-123", role: "ADMIN" },
        });

        const mockLogs = [{ id: "notif-abc", title: "Global Alert", body: "News" }];
        (db.notification.findMany as jest.Mock).mockResolvedValue(mockLogs);
        (db.notification.count as jest.Mock).mockResolvedValue(1);

        const req = new NextRequest("http://localhost/api/admin/notifications?page=1&limit=10", {
          headers: { "x-user-role": "ADMIN" },
        });
        const res = await getAdminNotifications(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.notifications).toHaveLength(1);
        expect(data.pagination.totalCount).toBe(1);
      });
    });

    describe("POST /api/admin/notifications", () => {
      it("should deny standard users", async () => {
        (auth as jest.Mock).mockResolvedValue({
          user: { id: "user-123", role: "USER" },
        });

        const req = new NextRequest("http://localhost/api/admin/notifications", {
          method: "POST",
          body: JSON.stringify({ userId: "all", type: "BOTH", title: "A", body: "B" }),
        });
        const res = await triggerAdminNotification(req);
        expect(res.status).toBe(401);
      });

      it("should allow admins to trigger notification jobs", async () => {
        (auth as jest.Mock).mockResolvedValue({
          user: { id: "admin-123", role: "ADMIN" },
        });

        const req = new NextRequest("http://localhost/api/admin/notifications", {
          method: "POST",
          headers: { "x-user-role": "ADMIN" },
          body: JSON.stringify({ userId: "all", type: "BOTH", title: "A", body: "B" }),
        });
        const res = await triggerAdminNotification(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.success).toBe(true);
        expect(notificationQueue.add).toHaveBeenCalledWith("send-notification", {
          userId: "all",
          type: "BOTH",
          title: "A",
          body: "B",
          url: undefined,
          image: undefined,
          broadcastId: expect.stringMatching(/^bc-/),
        });
      });
    });

    describe("DELETE /api/admin/notifications", () => {
      it("should delete log successfully if admin", async () => {
        (auth as jest.Mock).mockResolvedValue({
          user: { id: "admin-123", role: "ADMIN" },
        });
        (db.notification.delete as jest.Mock).mockResolvedValue({ id: "notif-abc" });

        const req = new NextRequest("http://localhost/api/admin/notifications?id=notif-abc", {
          method: "DELETE",
        });
        const res = await deleteAdminNotification(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.message).toBe("اعلان با موفقیت حذف شد");
        expect(db.notification.delete).toHaveBeenCalledWith({
          where: { id: "notif-abc" },
        });
      });
    });
  });
});
