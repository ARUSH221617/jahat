import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomInt } from "node:crypto";

async function signIn(
  page: Page,
  db: PrismaClient,
  mobile: string,
  baseURL: string,
) {
  const code = randomInt(100000, 1000000);
  await db.otp.create({
    data: { mobile, code, expiresAt: new Date(Date.now() + 120_000) },
  });
  const { csrfToken } = await (await page.request.get("/api/auth/csrf")).json();
  await page.request.post("/api/auth/callback/otp", {
    form: {
      csrfToken,
      mobile,
      code: String(code),
      callbackUrl: `${baseURL}/learn`,
    },
    maxRedirects: 0,
  });
  return db.user.findUniqueOrThrow({ where: { mobile } });
}

test("remediation uses owned finalized attempts and links unlocked course evidence", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(
    process.env.STUDENT_TEST_DB !== "local-spec008" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:55487/postgres") ||
      !baseURL?.startsWith("http://127.0.0.1:"),
    "requires disposable local database",
  );
  const db = new PrismaClient();
  const suffix = randomInt(1e8);
  const mobile = `test-study-${suffix}`;
  const outsider = `test-study-other-${suffix}`;
  const slug = `study-course-${suffix}`;
  let productId: string | undefined;
  let orderId: string | undefined;
  try {
    const user = await signIn(page, db, mobile, baseURL!);
    const product = await db.product.create({
      data: {
        slug,
        title: "تمرین جمع",
        description: "تمرین جمع",
        type: "COURSE",
        thumbnail: "",
      },
    });
    productId = product.id;
    const course = await db.course.create({
      data: { productId, instructorId: user.id, duration: "10" },
    });
    const order = await db.order.create({
      data: {
        userId: user.id,
        status: "COMPLETED",
        totalPrice: 0,
        priceAfterDiscount: 0,
        firstName: "دانش‌آموز",
        lastName: "آزمایشی",
        phone: mobile,
        items: { create: { productId, quantity: 1, price: 0 } },
      },
    });
    orderId = order.id;
    const chapter = await db.courseChapter.create({
      data: { title: "فصل جمع", courseId: course.id },
    });
    const [visible, locked] = await Promise.all([
      db.courseLesson.create({
        data: { title: "مرور جمع", chapterId: chapter.id },
      }),
      db.courseLesson.create({
        data: { title: "درس قفل‌شده", chapterId: chapter.id },
      }),
    ]);
    const exam = await db.exam.create({
      data: {
        courseId: course.id,
        title: "آزمون جمع",
        questions: {
          create: {
            questionText: "دو به علاوه سه چند می‌شود؟",
            correctAnswer: "five",
            options: [
              { id: "four", text: "چهار" },
              { id: "five", text: "پنج" },
            ],
          },
        },
      },
      include: { questions: true },
    });
    const roadmap = await db.roadmap.create({
      data: { title: "نقشه جمع", courseId: course.id, isPublished: true },
    });
    const [lessonNode] = await Promise.all([
      db.roadmapNode.create({
        data: {
          roadmapId: roadmap.id,
          chapterId: chapter.id,
          lessonId: visible.id,
          title: visible.title,
        },
      }),
      db.roadmapNode.create({
        data: {
          roadmapId: roadmap.id,
          chapterId: chapter.id,
          lessonId: locked.id,
          title: locked.title,
        },
      }),
      db.roadmapNode.create({
        data: {
          roadmapId: roadmap.id,
          chapterId: chapter.id,
          examId: exam.id,
          title: exam.title,
          type: "MINI_EXAM",
        },
      }),
    ]);
    const userRoadmap = await db.userRoadmap.create({
      data: { userId: user.id, roadmapId: roadmap.id },
    });
    await db.userNodeProgress.create({
      data: {
        userId: user.id,
        userRoadmapId: userRoadmap.id,
        nodeId: lessonNode.id,
        status: "COMPLETED",
      },
    });
    await db.lessonProgress.create({
      data: {
        userId: user.id,
        lessonId: visible.id,
        completed: true,
        progress: 100,
      },
    });
    const attempt = await db.examSubmission.create({
      data: {
        examId: exam.id,
        userId: user.id,
        submittedAt: new Date(),
        status: "AUTO_GRADED",
        totalScore: 0,
        answers: {
          create: {
            questionId: exam.questions[0].id,
            selectedOption: "four",
            isCorrect: false,
          },
        },
      },
    });
    const pending = await db.examSubmission.create({
      data: {
        examId: exam.id,
        userId: user.id,
        submittedAt: new Date(),
        status: "PENDING_REVIEW",
      },
    });
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/learn/remedial/${attempt.id}`);
    await expect(
      page.getByRole("paragraph").filter({ hasText: "نمرهٔ ثبت‌شده" }),
    ).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole("definition").filter({ hasText: "پنج" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "مرور جمع" })).toHaveAttribute(
      "href",
      `/dashboard/learn/${slug}?lesson=${visible.id}`,
    );
    await expect(page.getByRole("link", { name: "درس قفل‌شده" })).toHaveCount(
      0,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    if (process.env.STUDENT_TEST_AI_UNAVAILABLE === "1") {
      await page.getByRole("button", { name: "دریافت پیشنهاد مرور" }).click();
      await expect(
        page.getByRole("status").getByText(/پیشنهاد آماده نشد/),
      ).toBeVisible({ timeout: 30_000 });
      await expect(
        page.getByRole("button", { name: "افزودن به لایتنر" }),
      ).toBeEnabled();
    }
    await page.screenshot({ path: info.outputPath("remediation-mobile.png") });
    await page.goto(`/learn/remedial/${pending.id}`);
    await expect(
      page.getByText("در انتظار تصحیح").and(page.locator(":visible")),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "دریافت پیشنهاد مرور" }),
    ).toHaveCount(0);
    await page.goto(`/learn/reports?course=${course.id}&days=7`);
    await expect(page.getByRole("link", { name: /مرور جمع/ })).toHaveAttribute(
      "href",
      `/dashboard/learn/${slug}?lesson=${visible.id}`,
    );
    const other = await browser.newContext({ baseURL });
    try {
      const otherPage = await other.newPage();
      await signIn(otherPage, db, outsider, baseURL!);
      await otherPage.goto(`/learn/remedial/${attempt.id}`);
      await expect(
        otherPage.getByRole("heading", { name: "آزمون جمع" }),
      ).toHaveCount(0);
      await expect(otherPage.getByText("پنج", { exact: true })).toHaveCount(0);
    } finally {
      await other.close();
    }
  } finally {
    if (orderId) await db.order.delete({ where: { id: orderId } });
    if (productId) await db.product.delete({ where: { id: productId } });
    await db.otp.deleteMany({ where: { mobile: { in: [mobile, outsider] } } });
    await db.user.deleteMany({ where: { mobile: { in: [mobile, outsider] } } });
    await db.$disconnect();
  }
});
