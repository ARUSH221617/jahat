import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tool } from "ai";
import { generateImage } from "@/lib/ai/generate-image";

const checkAdmin = async () => {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "ADMIN")) {
    throw new Error("Unauthorized: Admin access required");
  }
  return session;
};

// Books (Create / Update / Delete / Read)
export const createBook = tool({
  description: "Create a new digital Book/PDF product in the store. Requires admin privileges.",
  inputSchema: z.object({
    title: z.string(),
    description: z.string(),
    price: z.number().default(0),
    author: z.string().optional(),
    pages: z.number().optional(),
    pdfUrl: z.string().optional(),
    categoryName: z.string().optional(),
    thumbnailUrl: z.string().optional(),
    thumbnailPrompt: z.string().optional(),
  }),
  execute: async ({ title, description, price, author, pages, pdfUrl, categoryName, thumbnailUrl, thumbnailPrompt }) => {
    await checkAdmin();
    let thumbnail = thumbnailUrl || "";
    if (!thumbnail && thumbnailPrompt) {
      try {
        thumbnail = await generateImage(thumbnailPrompt);
      } catch (e) {
        thumbnail = "https://placehold.co/600x800?text=Book";
      }
    } else if (!thumbnail) {
      thumbnail = "https://placehold.co/600x800?text=Book";
    }

    let categoryId: string | undefined = undefined;
    if (categoryName) {
      const slug = categoryName.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-");
      const cat = await db.contentCategory.upsert({
        where: { slug },
        update: {},
        create: { name: categoryName, slug },
      });
      categoryId = cat.id;
    }

    const product = await db.product.create({
      data: {
        title,
        description,
        price,
        thumbnail,
        type: "BOOK",
      },
    });

    const book = await db.book.create({
      data: {
        author,
        pages,
        pdfUrl,
        productId: product.id,
        categoryId,
      },
      include: { product: true, category: true },
    });

    return { success: true, book };
  },
});

export const updateBook = tool({
  description: "Update an existing book or its product info. Requires admin privileges.",
  inputSchema: z.object({
    id: z.string(),
    title: z.string().optional(),
    description: z.string().optional(),
    price: z.number().optional(),
    author: z.string().optional(),
    pages: z.number().optional(),
    pdfUrl: z.string().optional(),
    thumbnailUrl: z.string().optional(),
  }),
  execute: async ({ id, title, description, price, author, pages, pdfUrl, thumbnailUrl }) => {
    await checkAdmin();
    const existing = await db.book.findUnique({ where: { id }, include: { product: true } });
    if (!existing) return { error: "Book not found" };

    if (title || description !== undefined || price !== undefined || thumbnailUrl) {
      await db.product.update({
        where: { id: existing.productId },
        data: {
          title: title || undefined,
          description: description || undefined,
          price: price !== undefined ? price : undefined,
          thumbnail: thumbnailUrl || undefined,
        },
      });
    }

    const updated = await db.book.update({
      where: { id },
      data: {
        author: author !== undefined ? author : undefined,
        pages: pages !== undefined ? pages : undefined,
        pdfUrl: pdfUrl !== undefined ? pdfUrl : undefined,
      },
      include: { product: true, category: true },
    });

    return { success: true, book: updated };
  },
});

// Podcasts (Create / Update / Delete / Read)
export const createPodcast = tool({
  description: "Create a new audio Podcast episode/channel. Requires admin privileges.",
  inputSchema: z.object({
    title: z.string(),
    description: z.string(),
    price: z.number().default(0),
    audioUrl: z.string().optional(),
    duration: z.string().optional(),
    host: z.string().optional(),
    categoryName: z.string().optional(),
    thumbnailUrl: z.string().optional(),
    thumbnailPrompt: z.string().optional(),
  }),
  execute: async ({ title, description, price, audioUrl, duration, host, categoryName, thumbnailUrl, thumbnailPrompt }) => {
    await checkAdmin();
    let thumbnail = thumbnailUrl || "";
    if (!thumbnail && thumbnailPrompt) {
      try {
        thumbnail = await generateImage(thumbnailPrompt);
      } catch (e) {
        thumbnail = "https://placehold.co/600x600?text=Podcast";
      }
    } else if (!thumbnail) {
      thumbnail = "https://placehold.co/600x600?text=Podcast";
    }

    let categoryId: string | undefined = undefined;
    if (categoryName) {
      const slug = categoryName.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-");
      const cat = await db.contentCategory.upsert({
        where: { slug },
        update: {},
        create: { name: categoryName, slug },
      });
      categoryId = cat.id;
    }

    const product = await db.product.create({
      data: {
        title,
        description,
        price,
        thumbnail,
        type: "PODCAST",
      },
    });

    const podcast = await db.podcast.create({
      data: {
        audioUrl,
        host,
        productId: product.id,
        categoryId,
      },
      include: { product: true, category: true },
    });

    return { success: true, podcast };
  },
});

// Coupons (Create / Update / Delete)
export const createCoupon = tool({
  description: "Create a new discount coupon code. Requires admin privileges.",
  inputSchema: z.object({
    code: z.string().describe("e.g. NOROOZ1405"),
    discountPercent: z.number().min(1).max(100),
    maxUses: z.number().optional(),
    expiresAt: z.string().optional().describe("ISO date string"),
  }),
  execute: async ({ code, discountPercent, maxUses, expiresAt }) => {
    await checkAdmin();
    try {
      const coupon = await db.coupon.create({
        data: {
          code: code.toUpperCase().trim(),
          discountPercent,
          maxUses: maxUses || null,
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        },
      });
      return { success: true, coupon };
    } catch (e: any) {
      return { error: `Failed to create coupon: ${e.message}` };
    }
  },
});

// Notifications (Send / Broadcast)
export const createNotification = tool({
  description: "Send or broadcast a new platform-wide notification to users. Requires admin privileges.",
  inputSchema: z.object({
    title: z.string(),
    body: z.string(),
    type: z.string().default("BROADCAST"),
    url: z.string().optional(),
    userId: z.string().optional().describe("Target User ID (leave empty for broadcast to all)"),
  }),
  execute: async ({ title, body, type, url, userId }) => {
    await checkAdmin();
    try {
      if (userId) {
        const notification = await db.notification.create({
          data: {
            title,
            body,
            url,
            userId,
          },
        });
        return { success: true, notification };
      } else {
        const users = await db.user.findMany({ select: { id: true } });
        await db.notification.createMany({
          data: users.map((u) => ({
            title,
            body,
            url,
            userId: u.id,
          })),
        });
        return { success: true, message: `Notification broadcasted to ${users.length} users` };
      }
    } catch (e: any) {
      return { error: `Failed to create notification: ${e.message}` };
    }
  },
});

// Moderation (Comments & Reviews)
export const moderateComment = tool({
  description: "Approve, Reject, or Delete user comments across the site. Requires admin privileges.",
  inputSchema: z.object({
    commentId: z.string(),
    action: z.enum(["APPROVE", "REJECT", "DELETE"]),
  }),
  execute: async ({ commentId, action }) => {
    await checkAdmin();
    try {
      if (action === "DELETE") {
        await db.comment.delete({ where: { id: commentId } });
        return { success: true, message: "Comment deleted successfully." };
      }

      const updated = await db.comment.update({
        where: { id: commentId },
        data: { status: action === "APPROVE" ? "APPROVED" : "REJECTED" },
      });
      return { success: true, comment: updated };
    } catch (e: any) {
      return { error: `Failed to moderate comment: ${e.message}` };
    }
  },
});

// Categories & Grades
export const createCategory = tool({
  description: "Create a new content/product category. Requires admin privileges.",
  inputSchema: z.object({
    name: z.string(),
    description: z.string().optional(),
  }),
  execute: async ({ name, description }) => {
    await checkAdmin();
    const slug = name.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-");
    const category = await db.contentCategory.upsert({
      where: { slug },
      update: { description },
      create: { name, slug, description },
    });
    return { success: true, category };
  },
});

export const createGrade = tool({
  description: "Create a new course educational grade level (e.g. پایه دهم). Requires admin privileges.",
  inputSchema: z.object({
    name: z.string(),
    description: z.string().optional(),
  }),
  execute: async ({ name, description }) => {
    await checkAdmin();
    const slug = name.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-");
    const grade = await db.courseGrade.upsert({
      where: { slug },
      update: { description },
      create: { name, slug, description },
    });
    return { success: true, grade };
  },
});

// Brand Memory & Prompts (AI Tuning)
export const readBrandMemories = tool({
  description: "List stored brand memories, guidelines, voice guidelines, and knowledge rules used by AI blog orchestrator. Requires admin privileges.",
  inputSchema: z.object({
    limit: z.number().default(20),
  }),
  execute: async ({ limit }) => {
    await checkAdmin();
    const memories = await db.brandMemory.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
    });
    return { success: true, count: memories.length, memories };
  },
});

export const createBrandMemory = tool({
  description: "Save a new brand guideline, tone rule, or voice constraint for AI generation. Requires admin privileges.",
  inputSchema: z.object({
    title: z.string(),
    content: z.string(),
    category: z.string().default("tone_and_voice"),
    isActive: z.boolean().default(true),
  }),
  execute: async ({ title, content, category, isActive }) => {
    await checkAdmin();
    const memory = await db.brandMemory.create({
      data: {
        title,
        content,
        tags: category,
      },
    });
    return { success: true, memory };
  },
});
