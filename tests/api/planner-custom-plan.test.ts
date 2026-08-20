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

    const firstCallData = (db.scheduledPost.create as jest.Mock).mock.calls[0][0].data;
    expect(firstCallData.title).toBe("راهنمای جامع React 19 برای توسعه‌دهندگان");
    expect(firstCallData.customPrompt).toBe("بر آموزش‌های کاربردی و مثال‌های کدنویسی واقعی تمرکز شود");
    expect(firstCallData.enableSearch).toBe(false);
    expect(firstCallData.status).toBe("PENDING");

    const scheduledDate = new Date(firstCallData.scheduledFor);
    expect(scheduledDate.getHours()).toBe(14);
    expect(scheduledDate.getMinutes()).toBe(30);
  });

  it("supports custom day quotas matrix (e.g. 20 on Sunday, 1 on Monday, 40 on Friday = 61 posts)", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });

    // Mock returning 15 items per batch
    (runBlogTask as jest.Mock).mockImplementation(async () => {
      const items = Array.from({ length: 15 }, (_, i) => ({
        title: `عنوان تخصصی شماره ${i + 1}`,
        topic: `موضوع آموزشی جامع ${i + 1}`,
        primaryKeyword: `کلیدواژه ${i + 1}`,
      }));
      return JSON.stringify(items);
    });

    (db.scheduledPost.create as jest.Mock).mockImplementation(({ data }) =>
      Promise.resolve({ id: "post-quota", ...data })
    );

    const result = await customPlanAction({
      startDate: "2026-09-06T00:00:00.000Z", // Sunday (day 0)
      scheduleTime: "09:00",
      timeSpreadMinutes: 30,
      dayQuotas: {
        "0": 20, // 20 on Sunday
        "1": 1,  // 1 on Monday
        "5": 40, // 40 on Friday
      },
      weeksCount: 1,
      topicFocus: "هوش مصنوعی و یادگیری عمیق",
      enableSearch: true,
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain("61 پست");
    expect(db.scheduledPost.create).toHaveBeenCalledTimes(61);

    // Verify first post is on Sunday at 09:00
    const firstCall = (db.scheduledPost.create as jest.Mock).mock.calls[0][0].data;
    const firstDate = new Date(firstCall.scheduledFor);
    expect(firstDate.getDay()).toBe(0); // Sunday
    expect(firstDate.getHours()).toBe(9);
    expect(firstDate.getMinutes()).toBe(0);

    // Verify 2nd post on Sunday is at 09:30
    const secondCall = (db.scheduledPost.create as jest.Mock).mock.calls[1][0].data;
    const secondDate = new Date(secondCall.scheduledFor);
    expect(secondDate.getDay()).toBe(0);
    expect(secondDate.getHours()).toBe(9);
    expect(secondDate.getMinutes()).toBe(30);

    // Verify 21st post (index 20) is on Monday (day 1)
    const mondayCall = (db.scheduledPost.create as jest.Mock).mock.calls[20][0].data;
    const mondayDate = new Date(mondayCall.scheduledFor);
    expect(mondayDate.getDay()).toBe(1); // Monday
    expect(mondayDate.getHours()).toBe(9);
  });
});
