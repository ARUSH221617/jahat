import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tool } from "ai";

const checkAdmin = async () => {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "ADMIN")) {
    throw new Error("Unauthorized: Admin access required");
  }
  return session;
};

// Books
export const readBooks = tool({
  description: "List books and PDF products in the store. Requires admin privileges.",
  inputSchema: z.object({
    query: z.string().optional(),
    limit: z.number().default(15),
  }),
  execute: async ({ query, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (query) {
      where.product = {
        title: { contains: query, mode: "insensitive" },
      };
    }
    const books = await db.book.findMany({
      where,
      take: limit,
      include: { product: true, category: true },
      orderBy: { product: { createdAt: "desc" } },
    });
    return { success: true, count: books.length, books };
  },
});

// Podcasts
export const readPodcasts = tool({
  description: "List audio podcasts and episodes. Requires admin privileges.",
  inputSchema: z.object({
    query: z.string().optional(),
    limit: z.number().default(15),
  }),
  execute: async ({ query, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (query) {
      where.product = {
        title: { contains: query, mode: "insensitive" },
      };
    }
    const podcasts = await db.podcast.findMany({
      where,
      take: limit,
      include: { product: true, category: true },
      orderBy: { product: { createdAt: "desc" } },
    });
    return { success: true, count: podcasts.length, podcasts };
  },
});

// Orders & Transactions
export const readOrders = tool({
  description: "List customer orders and payment transactions. Requires admin privileges.",
  inputSchema: z.object({
    status: z.enum(["PENDING", "COMPLETED", "FAILED", "CANCELLED"]).optional(),
    limit: z.number().default(15),
  }),
  execute: async ({ status, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (status) where.status = status;
    const orders = await db.order.findMany({
      where,
      take: limit,
      include: {
        user: { select: { id: true, name: true, mobile: true } },
        items: { include: { product: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, count: orders.length, orders };
  },
});

// Coupons
export const readCoupons = tool({
  description: "List discount coupons and their usage status. Requires admin privileges.",
  inputSchema: z.object({
    code: z.string().optional(),
    limit: z.number().default(15),
  }),
  execute: async ({ code, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (code) where.code = { contains: code, mode: "insensitive" };
    const coupons = await db.coupon.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
    });
    return { success: true, count: coupons.length, coupons };
  },
});

// Comments & Feedback
export const readComments = tool({
  description: "List and filter user comments across courses, products, or lessons. Requires admin privileges.",
  inputSchema: z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
    type: z.string().optional().describe("e.g. course, product, book"),
    limit: z.number().default(15),
  }),
  execute: async ({ status, type, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    const comments = await db.comment.findMany({
      where,
      take: limit,
      include: { user: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, count: comments.length, comments };
  },
});

// Media Assets & Transcoding
export const readMediaAssets = tool({
  description: "List uploaded video assets, HLS streams, and video transcoding statuses. Requires admin privileges.",
  inputSchema: z.object({
    status: z.enum(["DRAFT", "UPLOADING", "QUEUED", "PROCESSING", "READY", "FAILED"]).optional(),
    query: z.string().optional(),
    limit: z.number().default(15),
  }),
  execute: async ({ status, query, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (status) where.status = status;
    if (query) {
      where.OR = [
        { title: { contains: query, mode: "insensitive" } },
        { originalFilename: { contains: query, mode: "insensitive" } },
      ];
    }
    const assets = await db.mediaAsset.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
    });
    return {
      success: true,
      count: assets.length,
      assets: assets.map((a) => ({
        ...a,
        fileSize: Number(a.fileSize),
      })),
    };
  },
});

// Notifications
export const readNotifications = tool({
  description: "List global push notifications sent to users. Requires admin privileges.",
  inputSchema: z.object({
    limit: z.number().default(10),
  }),
  execute: async ({ limit }) => {
    await checkAdmin();
    const notifications = await db.notification.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
    });
    return { success: true, count: notifications.length, notifications };
  },
});
