import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomInt } from "node:crypto";

test("protected learning links preserve their destination", async ({
  request,
  baseURL,
}) => {
  const res = await request.get("/learn/roadmap/example", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  const url = new URL(res.headers().location, baseURL);
  expect(url.pathname).toBe("/login");
  expect(url.searchParams.get("redirectUrl")).toContain(
    "/learn/roadmap/example",
  );
});

test("isolated student can create and review a card on mobile", async ({
  page,
  context,
  request,
  baseURL,
}, info) => {
  test.skip(
    process.env.STUDENT_TEST_DB !== "local-spec008" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:55487/postgres") ||
      !baseURL?.startsWith("http://127.0.0.1:"),
    "requires disposable local database",
  );
  const db = new PrismaClient();
  const mobile = "test-student-" + randomInt(1e8);
  const code = randomInt(100000, 1000000);
  let productId: string | undefined;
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
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/learn");
    await expect(
      page.getByRole("heading", { name: "دوره‌های من" }),
    ).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: info.outputPath("home.png") });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.goto("/learn/review");
    await page.getByLabel("پرسش").fill("دو به علاوه دو");
    await page.getByLabel("پاسخ").fill("چهار");
    await page.getByRole("button", { name: "ساخت کارت" }).click();
    await page.getByText("نمایش پاسخ").click({ timeout: 10000 });
    await page.getByRole("button", { name: "یادم بود" }).click();
    await expect(page.getByText(/یادآوری موفق/)).toBeVisible({
      timeout: 10000,
    });
    await page.reload();
    await expect(
      page.getByRole("region", { name: "نوبت مرور" }).getByText(/مرور بعدی/),
    ).toBeVisible({ timeout: 10000 });
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto("/learn/settings");
    await page.getByLabel("ظاهر").selectOption("dark");
    await page.getByRole("button", { name: "ذخیره تغییرات" }).click();
    await expect(page.locator(".student")).toHaveAttribute(
      "data-theme",
      "dark",
      { timeout: 10000 },
    );
    await page.goto("/learn/profile");
    await expect(
      page.getByRole("link", { name: "ویرایش پروفایل" }),
    ).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: info.outputPath("profile.png") });
    const user = await db.user.findUniqueOrThrow({ where: { mobile } });
    const product = await db.product.create({
      data: {
        title: "paper",
        description: "paper",
        type: "COURSE",
        thumbnail: "",
      },
    });
    productId = product.id;
    const course = await db.course.create({
      data: { productId, instructorId: user.id, duration: "10" },
    });
    const exam = await db.exam.create({
      data: {
        courseId: course.id,
        title: "paper",
        questions: {
          create: {
            questionText: "paper",
            submissionType: "PAPER_UPLOAD",
            type: "DESCRIPTIVE",
          },
        },
      },
      include: { questions: true },
    });
    const submission = await db.examSubmission.create({
      data: { examId: exam.id, userId: user.id },
    });
    const url =
      "/api/learn/paper/" + submission.id + "/" + exam.questions[0].id;
    const image = await page.screenshot();
    const headers = {
      "x-student-upload": "1",
      "sec-fetch-site": "same-origin",
    };
    expect(
      (
        await page.request.post(url, { headers, data: Buffer.from("invalid") })
      ).status(),
    ).toBe(415);
    expect(
      (await page.request.post(url, { headers, data: image })).status(),
    ).toBe(204);
    expect((await request.get(url)).status()).toBe(404);
    const saved = await page.request.get(url);
    expect(saved.headers()["content-type"]).toBe("image/jpeg");
    await db.examSubmission.update({
      where: { id: submission.id },
      data: { submittedAt: new Date() },
    });
    expect(
      (await page.request.post(url, { headers, data: image })).status(),
    ).toBe(404);

    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
      )
      .toBe(true);
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "اتصال اینترنت قطع شده" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "تلاش دوباره" }),
      ).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  } finally {
    if (productId) await db.product.delete({ where: { id: productId } });
    await db.otp.deleteMany({ where: { mobile } });
    await db.user.deleteMany({ where: { mobile } });
    await db.$disconnect();
  }
});
