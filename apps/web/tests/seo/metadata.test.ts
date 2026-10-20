/**
 * @jest-environment node
 */

import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { db } from "@/lib/db";

jest.mock("@/lib/db", () => ({
  db: {
    product: {
      findMany: jest.fn(),
    },
    post: {
      findMany: jest.fn(),
    },
  },
}));

describe("SEO Metadata & Sitemap Discovery [US6]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("indexes active products including COURSE, BOOK, PODCAST, BUNDLE and excludes dead routes", async () => {
    (db.product.findMany as jest.Mock).mockResolvedValue([
      { id: "p1", slug: "math-7", type: "COURSE", updatedAt: new Date("2026-01-01") },
      { id: "p2", slug: "algebra-book", type: "BOOK", updatedAt: new Date("2026-01-02") },
      { id: "p3", slug: "study-podcast", type: "PODCAST", updatedAt: new Date("2026-01-03") },
      { id: "p4", slug: "complete-bundle", type: "BUNDLE", updatedAt: new Date("2026-01-04") },
    ]);
    (db.post.findMany as jest.Mock).mockResolvedValue([
      { slug: "how-to-study-math", updatedAt: new Date("2026-01-05") },
    ]);

    const sitemapEntries = await sitemap();

    // Verify dead route /certificate is not indexed
    const certificateEntry = sitemapEntries.find((e) => e.url.includes("/certificate") && !e.url.includes("/certificate/"));
    expect(certificateEntry).toBeUndefined();

    // Verify course product has /courses/ prefix
    const courseEntry = sitemapEntries.find((e) => e.url.includes("/courses/math-7"));
    expect(courseEntry).toBeDefined();

    // Verify book product has /products/ prefix
    const bookEntry = sitemapEntries.find((e) => e.url.includes("/products/algebra-book"));
    expect(bookEntry).toBeDefined();
  });

  it("serves robots.txt with disallows for admin, api, dashboard, and cart", () => {
    const robotRules = robots();
    expect(robotRules.sitemap).toContain("/sitemap.xml");

    const rules = Array.isArray(robotRules.rules) ? robotRules.rules[0] : robotRules.rules;
    expect(rules.disallow).toContain("/admin/");
    expect(rules.disallow).toContain("/api/");
    expect(rules.disallow).toContain("/dashboard/");
    expect(rules.disallow).toContain("/cart/");
  });
});
