/**
 * @jest-environment node
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

const mockProducts = Array.from({ length: 20 }, (_, i) => ({
  id: `prod-${i}`,
  description: `Check out image https://example.com/old-image.png in product ${i}`,
}));

const mockPosts = Array.from({ length: 10 }, (_, i) => ({
  id: `post-${i}`,
  content: `Content with https://example.com/old-image.png in post ${i}`,
}));

const mockCourses = Array.from({ length: 5 }, (_, i) => ({
  id: `course-${i}`,
  gallery: [`https://example.com/old-image.png`, `https://example.com/other.png`],
}));

const mockTestimonials = Array.from({ length: 5 }, (_, i) => ({
  id: `testim-${i}`,
  content: `Testimonial with https://example.com/old-image.png`,
}));

const mockContacts = Array.from({ length: 5 }, (_, i) => ({
  id: `contact-${i}`,
  message: `Message with https://example.com/old-image.png`,
}));

jest.mock("@/lib/db", () => {
  const delayMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const updateManyFn = jest.fn().mockImplementation(async () => {
    await delayMs(10);
    return { count: 1 };
  });

  return {
    db: {
      product: {
        updateMany: updateManyFn,
        findMany: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return mockProducts;
        }),
        update: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return {};
        }),
      },
      book: {
        updateMany: updateManyFn,
      },
      course: {
        updateMany: updateManyFn,
        findMany: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return mockCourses;
        }),
        update: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return {};
        }),
      },
      post: {
        updateMany: updateManyFn,
        findMany: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return mockPosts;
        }),
        update: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return {};
        }),
      },
      podcast: {
        updateMany: updateManyFn,
      },
      user: {
        updateMany: updateManyFn,
      },
      notification: {
        updateMany: updateManyFn,
      },
      courseLesson: {
        updateMany: updateManyFn,
      },
      testimonial: {
        updateMany: updateManyFn,
        findMany: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return mockTestimonials;
        }),
        update: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return {};
        }),
      },
      contact: {
        findMany: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return mockContacts;
        }),
        update: jest.fn().mockImplementation(async () => {
          await delayMs(10);
          return {};
        }),
      },
    },
  };
});

jest.mock("@/lib/s3-storage", () => ({
  s3Delete: jest.fn().mockResolvedValue(undefined),
  s3Put: jest.fn().mockResolvedValue({ url: "/api/media/new-file.jpg" }),
  s3Get: jest.fn().mockResolvedValue({ Body: Buffer.from("test") }),
  getKeyFromUrl: jest.fn((url: string) => url),
}));

jest.mock("@/lib/permissions", () => ({
  hasPermission: jest.fn().mockResolvedValue(true),
}));

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { POST } from "@/app/api/admin/media/actions/route";

describe("Media Actions Performance & Functionality", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("updates database references correctly and records duration", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });

    const oldUrl = "https://example.com/old-image.png";
    const newUrl = "https://example.com/new-image.png";

    const req = new Request("http://localhost:3000/api/admin/media/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "replace_confirm",
        oldUrl,
        newUrl,
      }),
    });

    const start = Date.now();
    const res = await POST(req);
    const duration = Date.now() - start;

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);

    // Verify product description updates were executed for all matching products
    expect(db.product.update).toHaveBeenCalledTimes(mockProducts.length);
    for (const product of mockProducts) {
      const expectedDesc = product.description.replaceAll(oldUrl, newUrl);
      expect(db.product.update).toHaveBeenCalledWith({
        where: { id: product.id },
        data: { description: expectedDesc },
      });
    }

    // Verify post content updates
    expect(db.post.update).toHaveBeenCalledTimes(mockPosts.length);
    expect(db.course.update).toHaveBeenCalledTimes(mockCourses.length);
    expect(db.testimonial.update).toHaveBeenCalledTimes(mockTestimonials.length);
    expect(db.contact.update).toHaveBeenCalledTimes(mockContacts.length);

    console.log(`[Baseline Benchmark] Execution time: ${duration}ms`);
  });
});
