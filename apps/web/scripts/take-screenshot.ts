import { chromium } from "@playwright/test";
import { encode } from "next-auth/jwt";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

async function takeScreenshot() {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "secret";
  const token = await encode({
    token: {
      id: "cmtjyy51a0000d0h6xj7kfjwc",
      name: "A U",
      role: "ADMIN",
      mobile: "09028628251",
    },
    secret,
    salt: "authjs.session-token",
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "fa-IR",
  });

  await context.addCookies([
    {
      name: "authjs.session-token",
      value: token,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  const page = await context.newPage();
  console.log("Navigating to learn dashboard...");
  const response = await page.goto("http://localhost:3000/dashboard/learn/cmtyql0350007rk9fxs0cw5c9", {
    waitUntil: "networkidle",
    timeout: 30000,
  });

  console.log("Status:", response?.status(), "URL:", page.url());
  await page.waitForTimeout(1500);

  const screenshotPath = path.resolve(process.cwd(), "../../docs/lesson-redesign/screenshot-current.png");
  await page.screenshot({ path: screenshotPath, fullPage: false });
  console.log("Screenshot saved to:", screenshotPath);

  const fullScreenshotPath = path.resolve(process.cwd(), "../../docs/lesson-redesign/screenshot-full.png");
  await page.screenshot({ path: fullScreenshotPath, fullPage: true });
  console.log("Full screenshot saved to:", fullScreenshotPath);

  await browser.close();
}

takeScreenshot().catch(console.error);
