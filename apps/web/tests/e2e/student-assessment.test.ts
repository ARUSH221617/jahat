import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomInt } from "node:crypto";

test("an enrolled student unlocks the next step and a timed assessment finalizes once", async ({
  page,
  baseURL,
}, info) => {
  test.skip(
    process.env.STUDENT_TEST_DB !== "local-spec008" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:55487/postgres") ||
      process.env.CORE_API_URL !== "http://127.0.0.1:35490",
    "requires the disposable database and local Core API",
  );

  const db = new PrismaClient();
  const mobile = "test-assessment-" + randomInt(1e8);
  const code = randomInt(100000, 1000000);
  let productId: string | undefined;
  let orderId: string | undefined;
  try {
    await db.otp.create({
      data: { mobile, code, expiresAt: new Date(Date.now() + 120000) },
    });
    const { csrfToken } = await (
      await page.request.get("/api/auth/csrf")
    ).json();
    await page.request.post("/api/auth/callback/otp", {
      form: {
        csrfToken,
        mobile,
        code: String(code),
        callbackUrl: baseURL + "/learn",
      },
      maxRedirects: 0,
    });
    const user = await db.user.findUniqueOrThrow({ where: { mobile } });
    const product = await db.product.create({
      data: {
        title: "آزمون نمونهٔ ریاضی",
        description: "ریاضی",
        type: "COURSE",
        thumbnail: "",
      },
    });
    productId = product.id;
    orderId = (
      await db.order.create({
        data: {
          userId: user.id,
          firstName: "دانش‌آموز",
          lastName: "جهت",
          phone: mobile,
          totalPrice: 0,
          priceAfterDiscount: 0,
          status: "COMPLETED",
          items: { create: { productId, quantity: 1, price: 0 } },
        },
      })
    ).id;
    const course = await db.course.create({
      data: { productId, instructorId: user.id, duration: "10" },
    });
    const chapter = await db.courseChapter.create({
      data: { courseId: course.id, title: "جمع و تفریق" },
    });
    const first = await db.courseLesson.create({
      data: { chapterId: chapter.id, title: "جمع", order: 1 },
    });
    const next = await db.courseLesson.create({
      data: { chapterId: chapter.id, title: "تفریق", order: 2 },
    });
    const roadmap = await db.roadmap.create({
      data: {
        courseId: course.id,
        title: "مسیر نمونهٔ ریاضی",
        isPublished: true,
        nodes: {
          create: [
            {
              chapterId: chapter.id,
              lessonId: first.id,
              title: first.title,
              order: 1,
            },
            {
              chapterId: chapter.id,
              lessonId: next.id,
              title: next.title,
              order: 2,
            },
          ],
        },
      },
      include: { nodes: { orderBy: { order: "asc" } } },
    });
    const exam = await db.exam.create({
      data: {
        courseId: course.id,
        title: "آزمون جمع",
        durationMin: 5,
        questions: {
          create: {
            questionText: "دو به علاوهٔ دو چند می‌شود؟",
            options: ["سه", "چهار"],
            correctAnswer: "چهار",
          },
        },
      },
    });

    await db.petState.create({
      data: {
        userId: user.id,
        gems: 48,
        earnedToday: 48,
        earnedOn: new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Tehran",
        }).format(new Date()),
      },
    });
    const roadmapPath = "/learn/roadmap/" + course.id;
    const [firstNode, nextNode] = roadmap.nodes.map(({ id }) =>
      page.locator("[id='" + id + "']:visible"),
    );
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto(roadmapPath);
    await expect(firstNode).toHaveAttribute("data-state", "AVAILABLE");
    await expect(nextNode).toHaveAttribute("data-state", "LOCKED");
    const progress = await page.request.post("/api/user/progress", {
      data: { lessonId: first.id, completed: true, currentTime: 60 },
    });
    expect(progress.ok()).toBe(true);
    await page.reload();
    await expect(firstNode).toHaveAttribute("data-state", "COMPLETED");
    await expect(nextNode).toHaveAttribute("data-state", "AVAILABLE");
    await page.reload();
    await expect(nextNode).toHaveAttribute("data-state", "AVAILABLE");
    await expect(
      page.getByRole("progressbar", { name: "پیشرفت نقشه راه" }),
    ).toHaveAttribute("value", "1");
    await page.screenshot({ path: info.outputPath("roadmap.png") });
    expect(
      await db.petState.findUnique({ where: { userId: user.id } }),
    ).toMatchObject({
      currentXp: roadmap.nodes[0].xpReward,
      gems: 50,
      earnedToday: 50,
    });

    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/learn/exam/" + exam.id);
    await page.getByRole("button", { name: "تأیید و شروع آزمون" }).click();
    await expect(page.getByRole("timer")).toBeVisible({ timeout: 15000 });
    const start = () =>
      page.request.post(
        `${process.env.CORE_API_URL}/api/v1/exams/${exam.id}/start`,
        {
          headers: {
            "x-internal-service-key": process.env.INTERNAL_SERVICE_KEY || "",
            "x-user-id": user.id,
          },
        },
      );
    const starts = await Promise.all([start(), start()]);
    expect(starts.every((response) => response.ok())).toBe(true);
    const [firstStart, secondStart] = await Promise.all(
      starts.map((response) => response.json()),
    );
    expect(firstStart.submissionId).toEqual(expect.any(String));
    expect(secondStart.submissionId).toBe(firstStart.submissionId);
    await expect(page.getByRole("timer")).toHaveAttribute("dir", "ltr");
    await page.getByRole("radio", { name: "چهار" }).check();
    await expect(
      page.getByRole("status").getByText("پاسخ ذخیره شد."),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByRole("radio", { name: "چهار" })).toBeChecked();
    await page.locator(".exam-jump summary:visible").click();
    await page.getByRole("link", { name: /پرسش 1/ }).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.screenshot({ path: info.outputPath("assessment.png") });
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.getByRole("button", { name: "ثبت نهایی" }).click();
    await expect(page).toHaveURL(/\/learn\/exam\/[^/]+(?:#.*)?$/);

    const attempt = await db.examSubmission.findFirstOrThrow({
      where: { examId: exam.id, userId: user.id },
    });
    await db.examSubmission.update({
      where: { id: attempt.id },
      data: { startedAt: new Date(Date.now() - 6 * 60_000) },
    });
    await page.reload();
    await expect(page).toHaveURL("/learn/exam/result/" + attempt.id, {
      timeout: 15000,
    });
    const submissions = await db.examSubmission.findMany({
      where: { examId: exam.id, userId: user.id },
    });
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({ isPassed: true, totalScore: 100 });
  } finally {
    if (orderId) await db.order.delete({ where: { id: orderId } });
    if (productId) await db.product.delete({ where: { id: productId } });
    await db.otp.deleteMany({ where: { mobile } });
    await db.user.deleteMany({ where: { mobile } });
    await db.$disconnect();
  }
});
