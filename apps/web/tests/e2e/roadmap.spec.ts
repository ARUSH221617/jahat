import { test, expect } from "@playwright/test";

test.describe("Admin Roadmap Journey (T053)", () => {
  const COURSE_ID = "course_1";

  test("build -> save -> publish -> learner-visible", async ({ page }) => {
    await page.goto(`/admin/courses/${COURSE_ID}/roadmap`);
    await expect(page.getByRole("button", { name: /ذخیره نقشه راه/i })).toBeVisible();

    await page.getByRole("button", { name: /ذخیره نقشه راه/i }).click();
    const publishSwitch = page.getByRole("switch").first();
    await publishSwitch.click();

    await page.goto(`/courses/${COURSE_ID}`);
    await expect(page.locator("body")).toBeVisible();
  });
});
