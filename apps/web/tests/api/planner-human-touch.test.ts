/**
 * @jest-environment node
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    scheduledPost: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    generationRun: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    workflowEvent: {
      create: jest.fn(),
    },
    $transaction: jest.fn((promises) => Promise.all(promises)),
  },
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/ai/task-router", () => ({
  runBlogTask: jest.fn(),
}));

jest.mock("@/lib/planner", () => ({
  publishScheduledPost: jest.fn().mockResolvedValue({ status: "WAITING_REVIEW" }),
}));

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { runBlogTask } from "@/lib/ai/task-router";
import { publishScheduledPost } from "@/lib/planner";
import {
  createHumanTouchPostAction,
  generateTitleSuggestionsAction,
  generateOutlineDraftAction,
  generateTopicSuggestionsAction,
  generateKeywordsSuggestionsAction,
  generateDirectivesSuggestionsAction,
  generateAudienceAndToneAction,
  generateFullPlanAction,
} from "@/app/(admin)/admin/planner/actions";

describe("Human-Touch Blog Flow Actions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("createHumanTouchPostAction", () => {
    it("rejects non-admin users", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "user-1", role: "USER" },
      });

      const result = await createHumanTouchPostAction({
        topic: "هوش مصنوعی",
        title: "راهنمای هوش مصنوعی",
        primaryKeyword: "هوش مصنوعی",
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("Unauthorized");
    });

    it("creates post and run with custom topic, title, outline and humanTouch flag", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (db.scheduledPost.create as jest.Mock).mockResolvedValue({
        id: "post-100",
        title: "ساخت ایجنت با Next.js 15",
        topic: "آموزش هوش مصنوعی",
        primaryKeyword: "ساخت ایجنت",
        status: "WAITING_APPROVAL",
      });

      (db.generationRun.create as jest.Mock).mockResolvedValue({
        id: "run-555",
        type: "BLOG_POST",
        status: "RUNNING",
      });

      const result = await createHumanTouchPostAction({
        topic: "آموزش هوش مصنوعی",
        title: "ساخت ایجنت با Next.js 15",
        primaryKeyword: "ساخت ایجنت",
        secondaryKeywords: ["React 19", "LLM"],
        outline: "## ۱. مقدمه\n## ۲. پیاده‌سازی",
        customPrompt: "از کدهای تایپ‌اسکریپت استفاده شود",
        targetAudience: "برنامه‌نویسان",
        tone: "آموزشی و روان",
        enableSearch: true,
        humanTouch: true,
        startImmediately: true,
      });

      expect(result.success).toBe(true);
      expect(result.runId).toBe("run-555");
      expect(db.scheduledPost.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: "ساخت ایجنت با Next.js 15",
            topic: "آموزش هوش مصنوعی",
            primaryKeyword: "ساخت ایجنت",
            status: "GENERATING",
          }),
        })
      );

      expect(db.generationRun.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({
              humanTouch: true,
              customOutline: "## ۱. مقدمه\n## ۲. پیاده‌سازی",
            }),
          }),
        })
      );

      expect(publishScheduledPost).toHaveBeenCalledWith(
        "post-100",
        expect.objectContaining({
          runId: "run-555",
          humanTouch: true,
        })
      );
    });
  });

  describe("generateTitleSuggestionsAction", () => {
    it("calls task-router to return structured titles", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        JSON.stringify([
          "راهنمای جامع ساخت ایجنت با Next.js 15",
          "توسعه هوش مصنوعی در سال ۲۰۲۶ با React 19",
          "صفر تا صد ایجنت‌های هوشمند در وب مدرن",
        ])
      );

      const res = await generateTitleSuggestionsAction({
        topic: "هوش مصنوعی",
        primaryKeyword: "ساخت ایجنت",
      });

      expect(res.success).toBe(true);
      expect(res.titles).toHaveLength(3);
      expect(res.titles?.[0]).toContain("ساخت ایجنت");
    });
  });

  describe("generateOutlineDraftAction", () => {
    it("generates markdown outline using task-router", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        "## ۱. مقدمه\n### چرایی موضوع\n## ۲. آموزش عملی"
      );

      const res = await generateOutlineDraftAction({
        topic: "معماری ایجنت",
        title: "راهنمای معماری ایجنت",
      });

      expect(res.success).toBe(true);
      expect(res.outline).toContain("## ۱. مقدمه");
    });
  });

  describe("generateTopicSuggestionsAction", () => {
    it("calls task-router to return high-demand topics", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        JSON.stringify([
          "آموزش ریاضی هفتم از صفر تا تسلط",
          "روش‌های نوین حل مسائل ریاضی",
          "برنامه‌ریزی درسی برای امتحانات",
        ])
      );

      const res = await generateTopicSuggestionsAction({ seed: "ریاضی" });
      expect(res.success).toBe(true);
      expect(res.topics).toHaveLength(3);
      expect(res.topics?.[0]).toContain("ریاضی");
    });
  });

  describe("generateKeywordsSuggestionsAction", () => {
    it("extracts primary and secondary LSI keywords", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        JSON.stringify({
          primaryKeyword: "آموزش ریاضی هفتم",
          secondaryKeywords: ["نمونه سوال ریاضی", "حل مسئله", "روش مطالعه"],
        })
      );

      const res = await generateKeywordsSuggestionsAction({
        topic: "ریاضی هفتم",
        title: "آموزش کامل ریاضی هفتم",
      });

      expect(res.success).toBe(true);
      expect(res.primaryKeyword).toBe("آموزش ریاضی هفتم");
      expect(res.secondaryKeywords).toHaveLength(3);
    });
  });

  describe("generateDirectivesSuggestionsAction", () => {
    it("generates copywriting and SEO directives", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        "۱. از مثال‌های ملموس استفاده شود.\n۲. جدول مقایسه‌ای درج گردد."
      );

      const res = await generateDirectivesSuggestionsAction({
        topic: "یادگیری مفهومی",
        title: "چگونه ریاضی را مفهومی بخوانیم؟",
        targetAudience: "دانش‌آموزان هفتم",
        tone: "صمیمی و روان",
      });

      expect(res.success).toBe(true);
      expect(res.directives).toContain("جدول مقایسه‌ای");
    });
  });

  describe("generateAudienceAndToneAction", () => {
    it("determines target audience and tone", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        JSON.stringify({
          targetAudience: "دانش‌آموزان پایه هفتم و والدین",
          tone: "آموزشی، انگیزشی و صمیمی",
        })
      );

      const res = await generateAudienceAndToneAction({
        topic: "چرا فرزندم در ریاضی پیشرفت نمی‌کند؟",
        title: "راهنمای والدین برای تقویت ریاضی فرزندان",
      });

      expect(res.success).toBe(true);
      expect(res.targetAudience).toContain("والدین");
      expect(res.tone).toContain("آموزشی");
    });
  });

  describe("generateFullPlanAction", () => {
    it("generates complete plan with all fields automatically", async () => {
      (auth as jest.Mock).mockResolvedValue({
        user: { id: "admin-1", role: "ADMIN" },
      });

      (runBlogTask as jest.Mock).mockResolvedValue(
        JSON.stringify({
          topic: "آموزش ریاضی هفتم از صفر",
          title: "راهنمای جامع یادگیری ریاضی هفتم",
          primaryKeyword: "ریاضی هفتم",
          secondaryKeywords: ["روش مطالعه", "گام به گام"],
          outline: "## ۱. مقدمه\n## ۲. مفاهیم پایه\n## ۳. حل مسائل",
          customPrompt: "از مثال‌های تصویری و کاربردی استفاده شود",
          targetAudience: "دانش‌آموزان هفتم",
          tone: "گام‌به‌گام و روان",
        })
      );

      const res = await generateFullPlanAction({ seed: "ریاضی هفتم" });
      expect(res.success).toBe(true);
      expect(res.data).toBeDefined();
      expect(res.data?.topic).toBe("آموزش ریاضی هفتم از صفر");
      expect(res.data?.title).toBe("راهنمای جامع یادگیری ریاضی هفتم");
      expect(res.data?.primaryKeyword).toBe("ریاضی هفتم");
      expect(res.data?.secondaryKeywords).toHaveLength(2);
      expect(res.data?.outline).toContain("## ۱. مقدمه");
      expect(res.data?.customPrompt).toContain("مثال‌های تصویری");
      expect(res.data?.targetAudience).toBe("دانش‌آموزان هفتم");
      expect(res.data?.tone).toBe("گام‌به‌گام و روان");
    });
  });
});
