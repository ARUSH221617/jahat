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
      delete: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
    },
    promptPreset: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn((promises) => Promise.all(promises)),
  },
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/settings", () => ({
  getSetting: jest.fn().mockResolvedValue("fa"),
}));

jest.mock("@/lib/ai/blog/performance/feedback", () => ({
  getPlannerPerformanceFeedback: jest.fn().mockResolvedValue({
    strongTopics: ["نکست جی اس", "هوش مصنوعی"],
    highConversionTopics: ["دوره جامع فرانت اند"],
  }),
}));

jest.mock("@/lib/ai/task-router", () => ({
  runBlogTask: jest.fn(),
  runBlogTaskWithMetrics: jest.fn(),
}));

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { runBlogTask } from "@/lib/ai/task-router";
import { customPlanAction } from "@/app/(admin)/admin/planner/actions";

describe("Customizable Planner Engine (customPlanAction)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fails if user is not authenticated as admin", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "user-1", role: "USER" },
    });

    const result = await customPlanAction({
      count: 5,
      topicFocus: "هوش مصنوعی",
      enableSearch: false,
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("Unauthorized");
  });

  it("plans custom count of blog posts with custom time, topic focus, prompt and enableSearch toggle", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });

    const mockAiPlanResponse = JSON.stringify([
      {
        title: "راهنمای جامع React 19 برای توسعه‌دهندگان",
        topic: "بررسی تمام قابلیت‌های جدید ری‌اکت ۱۹ و هوک‌های مدرن",
        primaryKeyword: "ری اکت ۱۹",
      },
      {
        title: "آموزش Next.js 15 و Server Actions",
        topic: "توسعه فول‌استک و ساخت فرم‌های مدرن",
        primaryKeyword: "نکست جی اس ۱۵",
      },
      {
        title: "معماری ایجنت‌های هوش مصنوعی",
        topic: "طراحی خطوط لوله هوشمند با مدل‌های زبانی",
        primaryKeyword: "ایجنت هوش مصنوعی",
      },
    ]);

    (runBlogTask as jest.Mock).mockResolvedValue(mockAiPlanResponse);
    (db.scheduledPost.create as jest.Mock).mockImplementation(({ data }) =>
      Promise.resolve({ id: "post-123", ...data })
    );

    const result = await customPlanAction({
      count: 3,
      startDate: "2026-09-01T05:30:00.000Z",
      scheduleTime: "14:30",
      intervalDays: 2,
      topicFocus: "توسعه مدرن وب و هوش مصنوعی",
      customPrompt: "بر آموزش‌های کاربردی و مثال‌های کدنویسی واقعی تمرکز شود",
      enableSearch: false,
      targetAudience: "برنامه‌نویسان و دانشجویان کامپیوتر",
      tone: "آموزشی و عمیق",
      seedKeywords: ["ری‌اکت ۱۹", "نکست جی‌اس ۱۵", "ایجنت"],
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain("3 پست");
    expect(db.$transaction).toHaveBeenCalled();
    expect(db.scheduledPost.create).toHaveBeenCalledTimes(3);

    // Verify created data has enableSearch: false and customPrompt
    const firstCallData = (db.scheduledPost.create as jest.Mock).mock.calls[0][0].data;
    expect(firstCallData.title).toBe("راهنمای جامع React 19 برای توسعه‌دهندگان");
    expect(firstCallData.customPrompt).toBe("بر آموزش‌های کاربردی و مثال‌های کدنویسی واقعی تمرکز شود");
    expect(firstCallData.enableSearch).toBe(false);
    expect(firstCallData.status).toBe("PENDING");

    // Verify time was set to 14:30
    const scheduledDate = new Date(firstCallData.scheduledFor);
    expect(scheduledDate.getHours()).toBe(14);
    expect(scheduledDate.getMinutes()).toBe(30);
  });
});
