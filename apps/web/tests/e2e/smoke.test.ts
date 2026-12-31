import { test, expect } from "@playwright/test";

test.describe("Jahat Web Offline Smoke", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes("/api/auth/send-otp") && method === "POST") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
        return;
      }

      if (url.includes("/api/auth/session")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(null),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    });
  });

  test("renders RTL home page without uncaught page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");

    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "fa");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(page).toHaveTitle(/جهت/);

    const bodyText = await page.locator("body").innerText();
    expect(bodyText.trim().length).toBeGreaterThan(0);
    expect(pageErrors).toEqual([]);
  });

  test("renders /courses catalog offline without uncaught page errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/courses");
    await expect(
      page.getByRole("heading", { level: 1, name: /دوره‌های آموزشی/ })
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("validates mobile input on /login and transitions to OTP step using mocked API", async ({
    page,
  }) => {
    await page.goto("/login");

    const mobileInput = page.locator("#mobile");
    const submitBtn = page.getByRole("button", { name: "ارسال کد تایید" });

    await mobileInput.fill("1234");
    await submitBtn.click();
    await expect(
      page.getByText("شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)")
    ).toBeVisible();

    await mobileInput.fill("09123456789");
    await submitBtn.click();

    await expect(page.locator("#otp")).toBeVisible();
  });
});
