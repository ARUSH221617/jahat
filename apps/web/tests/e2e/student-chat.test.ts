import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomInt } from "node:crypto";

test("a learner reads a private room and sends a reply", async ({
  page,
  request,
  baseURL,
}, info) => {
  test.skip(
    process.env.STUDENT_TEST_DB !== "local-spec008" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:55487/postgres") ||
      process.env.CORE_API_URL !== "http://127.0.0.1:35490",
    "requires the disposable database and local Core API",
  );
  const db = new PrismaClient();
  const mobile = "test-chat-" + randomInt(1e8);
  const mentorMobile = mobile + "-mentor";
  const code = randomInt(100000, 1000000);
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
    const [student, mentor] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { mobile } }),
      db.user.create({ data: { name: "مربی", mobile: mentorMobile } }),
    ]);
    const room = await db.chat.create({
      data: {
        userId: mentor.id,
        title: "گفتگوی ریاضی",
        lastContext: { targetUserId: student.id },
      },
    });
    const first = await db.message.create({
      data: {
        chatId: room.id,
        role: "user",
        parts: [{ type: "text", text: "سؤالت را بپرس." }],
        attachments: [{ senderId: mentor.id }],
      },
    });

    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/learn/chat");
    const roomLink = page.getByRole("link", { name: /گفتگوی ریاضی/ });
    await expect(roomLink.getByLabel(/پیام خوانده‌نشده/)).toBeVisible();
    await roomLink.click();
    const messages = page.getByRole("log", { name: "پیام‌ها" });
    await expect(messages.getByText("سؤالت را بپرس.")).toBeVisible();
    await expect
      .poll(
        async () =>
          (
            await db.chatReadState.findUnique({
              where: { chatId_userId: { chatId: room.id, userId: student.id } },
            })
          )?.messageId,
      )
      .toBe(first.id);
    await messages.getByRole("button", { name: /پاسخ/ }).click();
    await page
      .getByRole("textbox", { name: "پیام" })
      .fill("جمع کسرها چطور انجام می‌شود؟");
    await page.getByRole("button", { name: "ارسال", exact: true }).click();
    await expect(
      messages.getByText("جمع کسرها چطور انجام می‌شود؟"),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await page.screenshot({ path: info.outputPath("chat-mobile.png") });
    const url =
      "/api/learn/chat/" +
      room.id +
      "?before=" +
      encodeURIComponent(new Date().toISOString());
    expect((await request.get(url)).status()).toBe(401);
    const reply = await page.request.get(url);
    expect(reply.headers()["cache-control"]).toBe("private, no-store");
    await expect(roomLink).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 840 });
    await expect(roomLink).toBeVisible();
    await page.screenshot({ path: info.outputPath("chat-desktop.png") });
  } finally {
    await db.otp.deleteMany({ where: { mobile } });
    await db.user.deleteMany({
      where: { mobile: { in: [mobile, mentorMobile] } },
    });
    await db.$disconnect();
  }
});
