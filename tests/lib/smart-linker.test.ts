/**
 * @jest-environment node
 */

jest.setTimeout(15000);

import {
  calculateMentionScore,
  placeSmartMentions,
} from "@/lib/ai/blog/mentions/smart-linker";
import { guardAgainst404Links } from "@/lib/ai/blog/mentions/broken-link-guard";
import { WorkflowContext } from "@/lib/ai/blog/orchestrator/context";

// Mock task-router and db
jest.mock("@/lib/ai/task-router", () => ({
  runBlogTaskWithMetrics: jest.fn().mockImplementation(async ({ prompt }) => {
    return {
      content: JSON.stringify({
        placedMentions: [
          {
            title: "آموزش ریاضی هفتم",
            url: "/courses/math-7",
            type: "course",
            anchorText: "دوره جامع ریاضی هفتم",
            intentFitScore: 0.92,
            relationType: "commercial",
          },
          {
            title: "چگونه در ریاضی پیشرفت کنیم؟",
            url: "/blog/how-to-improve-in-math",
            type: "post",
            anchorText: "راهنمای پیشرفت در ریاضی",
            intentFitScore: 0.88,
            relationType: "sibling",
          },
        ],
        linkedContent: `# یادگیری ریاضی\n\nبرای شروع می‌توانید از [راهنمای پیشرفت در ریاضی](/blog/how-to-improve-in-math) استفاده کنید.\n\n:::tip[دوره آموزشی پیشنهادی مرتبط]\nسرفصل‌های [دوره جامع ریاضی هفتم](/courses/math-7) را مشاهده کنید.\n:::\n\n\`\`\`mermaid\nflowchart TD\n  A --> B\n\`\`\`\n\n$f(x) = x^2$\n`,
      }),
      model: "ag/gemini-3.7-flash-medium",
      inputTokens: 350,
      outputTokens: 180,
      cost: 0.0001,
    };
  }),
}));

jest.mock("@/lib/db", () => ({
  db: {
    generationStep: {
      update: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
    },
    generationRun: {
      update: jest.fn().mockResolvedValue({}),
    },
    generationEvent: {
      create: jest.fn().mockResolvedValue({}),
    },
    course: {
      findMany: jest.fn().mockImplementation(async (args?: any) => {
        const courses = [
          {
            id: "course_1",
            targetAudience: "دانش‌آموزان پایه هفتم",
            category: { name: "ریاضی", slug: "math" },
            grade: { name: "پایه هفتم", slug: "grade-7" },
            product: {
              id: "prod_1",
              title: "دوره جامع آموزش ریاضی هفتم",
              slug: "math-7",
              description: "آموزش گام‌به‌گام و مفهومی ریاضی پایه هفتم",
              price: 1200000,
            },
          },
        ];
        if (args?.where?.OR) {
          const slugs = args.where.OR[1]?.product?.slug?.in || [];
          return courses.filter((c) => slugs.includes(c.product.slug));
        }
        return courses;
      }),
    },
    product: {
      findMany: jest.fn().mockImplementation(async (args?: any) => {
        const products = [
          {
            id: "prod_book_1",
            title: "کتاب کار ریاضی هفتم",
            slug: "math-workbook-7",
            description: "کتاب تمرین جامع",
            price: 250000,
            type: "BOOK",
          },
        ];
        if (args?.where?.OR) {
          const slugs = args.where.OR[1]?.slug?.in || [];
          return products.filter((p) => slugs.includes(p.slug));
        }
        return products;
      }),
    },
    post: {
      findMany: jest.fn().mockImplementation(async (args?: any) => {
        const posts = [
          {
            id: "post_1",
            title: "چگونه در ریاضی پیشرفت کنیم؟",
            slug: "how-to-improve-in-math",
            excerpt: "راهنمای عملی ارتقای نمره ریاضی",
            status: "PUBLISHED",
          },
        ];
        if (args?.where?.slug?.in) {
          const slugs = args.where.slug.in;
          return posts.filter((p) => slugs.includes(p.slug));
        }
        return posts;
      }),
    },
    contentPerformance: {
      findMany: jest.fn().mockResolvedValue([
        {
          postId: "post_1",
          ctr: 0.08,
          conversions: 2,
          clicks: 25,
          pageViews: 300,
        },
      ]),
    },
  },
}));

describe("Conversion-Aware Smart Linker & 404 Broken Link Guard", () => {
  describe("calculateMentionScore formula (PRD §24)", () => {
    it("calculates exact score matching PRD weights", () => {
      const score = calculateMentionScore({
        relevance: 1.0,
        intentFit: 1.0,
        ctr: 0.10,
        conversionRate: 0.05,
        spamRisk: 0.0,
      });
      expect(score).toBe(0.673);
    });

    it("penalizes high spam risk properly", () => {
      const normalScore = calculateMentionScore({
        relevance: 0.8,
        intentFit: 0.8,
        ctr: 0.05,
        conversionRate: 0.02,
        spamRisk: 0.0,
      });

      const spammedScore = calculateMentionScore({
        relevance: 0.8,
        intentFit: 0.8,
        ctr: 0.05,
        conversionRate: 0.02,
        spamRisk: 1.0,
      });

      expect(spammedScore).toBeLessThan(normalScore);
      expect(Number((normalScore - spammedScore).toFixed(3))).toBe(0.05);
    });
  });

  describe("guardAgainst404Links Fact-Check & Broken Link Guard", () => {
    it("preserves valid database links and heals non-existent 404 links", async () => {
      const mixedContent = `# راهنمای جامع\n\nبرای شروع [مقاله معتبر موجود](/blog/how-to-improve-in-math) را بخوانید.\nهمچنین [مقاله ناموجود در دیتابیس](/blog/non-existent-404-post) را هم بررسی کنید.\nبرای یادگیری کامل‌تر [دوره جامع](/courses/math-7) یا [کتاب کار](/products/math-workbook-7) مفید است.\nولی [دوره ناموجود](/courses/fake-course-404) وجود ندارد.\n`;

      const result = await guardAgainst404Links(mixedContent);

      expect(result.validLinksCount).toBe(3);
      expect(result.removed404LinksCount).toBe(2);

      // Valid links remain intact
      expect(result.sanitizedContent).toContain("[مقاله معتبر موجود](/blog/how-to-improve-in-math)");
      expect(result.sanitizedContent).toContain("[دوره جامع](/courses/math-7)");
      expect(result.sanitizedContent).toContain("[کتاب کار](/products/math-workbook-7)");

      // Broken links are unwrapped to plain text (eliminating 404s)
      expect(result.sanitizedContent).not.toContain("/blog/non-existent-404-post");
      expect(result.sanitizedContent).toContain("همچنین مقاله ناموجود در دیتابیس را هم بررسی کنید.");
      expect(result.sanitizedContent).not.toContain("/courses/fake-course-404");
      expect(result.sanitizedContent).toContain("ولی دوره ناموجود وجود ندارد.");
    });

    it("unwraps and removes all external links preserving anchor text", async () => {
      const contentWithExternal = `# یادگیری پایتون\n\nبرای مستندات به [مستندات پایتون](https://docs.python.org/3/) مراجعه کنید.\nهمچنین لینک HTML <a href="http://example.com/test">وبسایت دیگر</a> را هم بررسی کنید.\nلینک داخلی [مقاله داخلی](/blog/how-to-improve-in-math) باید حفظ شود.`;

      const result = await guardAgainst404Links(contentWithExternal);

      expect(result.removedExternalLinksCount).toBe(2);
      expect(result.sanitizedContent).not.toContain("https://docs.python.org/3/");
      expect(result.sanitizedContent).not.toContain("http://example.com/test");
      expect(result.sanitizedContent).toContain("برای مستندات به مستندات پایتون مراجعه کنید.");
      expect(result.sanitizedContent).toContain("همچنین لینک HTML وبسایت دیگر را هم بررسی کنید.");
      expect(result.sanitizedContent).toContain("[مقاله داخلی](/blog/how-to-improve-in-math)");
    });
  });

  describe("placeSmartMentions integration", () => {
    it("enriches article strictly with real DB entities and preserves widgets", async () => {
      const mockContext = new WorkflowContext({
        runId: "run_test_123",
        stepKey: "smart_mention",
        totalSteps: 12,
      });

      const initialContent = `# یادگیری ریاضی هفتم\n\nبرای یادگیری مفهومی باید تمرین حل کنید.\n\n\`\`\`mermaid\nflowchart TD\n  A --> B\n\`\`\`\n\n$f(x) = x^2$\n`;

      const result = await placeSmartMentions(mockContext, {
        content: initialContent,
        topic: "آموزش ریاضی هفتم",
        primaryKeyword: "ریاضی هفتم",
        title: "راهنمای جامع یادگیری ریاضی هفتم",
        intent: {
          primaryIntent: "TUTORIAL",
          journeyStage: "consideration",
          confidence: 0.9,
          recommendedAngle: "راهنمای گام‌به‌گام",
          targetAudiencePainPoints: ["ضعف پایه"],
        },
      });

      expect(result.output).toBeDefined();
      expect(result.output.placedMentions.length).toBe(2);
      expect(result.output.linkedContent).toContain(":::tip[دوره آموزشی پیشنهادی مرتبط]");
      expect(result.output.linkedContent).toContain("flowchart TD");
      expect(result.output.linkedContent).toContain("$f(x) = x^2$");

      const courseMention = result.output.placedMentions.find((m) => m.type === "course");
      expect(courseMention).toBeDefined();
      expect(courseMention?.url).toBe("/courses/math-7");

      const postMention = result.output.placedMentions.find((m) => m.type === "post");
      expect(postMention).toBeDefined();
      expect(postMention?.url).toBe("/blog/how-to-improve-in-math");
    });
  });
});
