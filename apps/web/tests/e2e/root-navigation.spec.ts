import { test, expect } from "@playwright/test";

/**
 * E2E navigation test verifying SPA transitions across route groups
 * without full browser reloads (single unified root <html><body> layout).
 */
test.describe("Root Layout SPA Navigation [US7]", () => {
  test("navigates across /, /courses, /blog, and /login without full page reload", async ({
    page,
  }) => {
    await page.goto("/");

    // Mark the window object so a full browser reload would clear it
    await page.evaluate(() => {
      (window as any).__spaNavigationMarker = true;
    });

    // Navigate to /courses via client-side link if present
    const coursesLink = page.locator('a[href="/courses"]').first();
    if (await coursesLink.isVisible()) {
      await coursesLink.click();
      await expect(page).toHaveURL(/\/courses/);
      const markerAfterCourses = await page.evaluate(
        () => (window as any).__spaNavigationMarker
      );
      expect(markerAfterCourses).toBe(true);
    }

    // Navigate to /blog via client-side link if present
    const blogLink = page.locator('a[href="/blog"]').first();
    if (await blogLink.isVisible()) {
      await blogLink.click();
      await expect(page).toHaveURL(/\/blog/);
      const markerAfterBlog = await page.evaluate(
        () => (window as any).__spaNavigationMarker
      );
      expect(markerAfterBlog).toBe(true);
    }

    // Navigate to /login via client-side link if present
    const loginLink = page.locator('a[href="/login"]').first();
    if (await loginLink.isVisible()) {
      await loginLink.click();
      await expect(page).toHaveURL(/\/login/);
      const markerAfterLogin = await page.evaluate(
        () => (window as any).__spaNavigationMarker
      );
      expect(markerAfterLogin).toBe(true);
    }
  });
});
