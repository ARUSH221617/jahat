/**
 * @jest-environment node
 */

import {
  calculateMentionScore,
  placeSmartMentions,
} from "@/lib/ai/blog/mentions/smart-linker";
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
            title: "روش مطالعه ریاضی",
            url: "/blog/روش-مطالعه-ریاضی",
            type: "topic_cluster",
            anchorText: "بهترین روش مطالعه ریاضی",
            intentFitScore: 0.88,
            relationType: "sibling",
          },
        ],
        linkedContent: `# یادگیری ریاضی\n\nبرای شروع می‌توانید از [بهترین روش مطالعه ریاضی](/blog/روش-مطالعه-ریاضی) استفاده کنید.\n\n:::tip[دوره آموزشی پیشنهادی مرتبط]\nسرفصل‌های [دوره جامع ریاضی هفتم](/courses/math-7) را مشاهده کنید.\n:::\n\n\`\`\`mermaid\nflowchart TD\n  A --> B\n\`\`\`\n\n$f(x) = x^2$\n`,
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
      findMany: jest.fn().mockResolvedValue([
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
      ]),
    },
    product: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    post: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: "post_1",
          title: "چگونه در ریاضی پیشرفت کنیم؟",
          slug: "how-to-improve-in-math",
          excerpt: "راهنمای عملی ارتقای نمره ریاضی",
        },
      ]),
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

describe("Conversion-Aware Smart Linker & Mentions Engine", () => {
  describe("calculateMentionScore formula (PRD §24)", () => {
    it("calculates exact score matching PRD weights", () => {
      // 0.45 * 1.0 + 0.20 * 1.0 + 0.15 * 0.10 + 0.15 * 0.05 - 0.05 * 0.0
      // = 0.45 + 0.20 + 0.015 + 0.0075 = 0.6725 -> 0.673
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

    it("clamps output within [0, 1] range", () => {
      const maxScore = calculateMentionScore({
        relevance: 2.0,
        intentFit: 2.0,
        ctr: 1.0,
        conversionRate: 1.0,
        spamRisk: 0.0,
      });
      expect(maxScore).toBeLessThanOrEqual(1.0);

      const minScore = calculateMentionScore({
        relevance: -1.0,
        intentFit: -1.0,
        ctr: -1.0,
        conversionRate: -1.0,
        spamRisk: 5.0,
      });
      expect(minScore).toBeGreaterThanOrEqual(0.0);
    });
  });

  describe("placeSmartMentions integration", () => {
    it("enriches article with placed mentions, preserving widgets and math blocks", async () => {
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

      const clusterMention = result.output.placedMentions.find((m) => m.type === "topic_cluster");
      expect(clusterMention).toBeDefined();
      expect(clusterMention?.relationType).toBe("sibling");
    });
  });
});
