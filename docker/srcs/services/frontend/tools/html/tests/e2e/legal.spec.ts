import { expect, test } from "@playwright/test";

test.describe("Legal pages", () => {
  test("privacy page loads and links to terms", async ({ page }) => {
    await page.goto("/en/privacy");

    await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
    await expect(page.getByText("Last updated: February 2026")).toBeVisible();

    await Promise.all([
      page.waitForURL(/\/en\/terms$/),
      page.getByRole("link", { name: "View Terms of Service →" }).click(),
    ]);
    await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
  });

  test("terms page loads and links to privacy", async ({ page }) => {
    await page.goto("/en/terms");

    await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible();
    await expect(page.getByText("Last updated: February 2026")).toBeVisible();

    await Promise.all([
      page.waitForURL(/\/en\/privacy$/),
      page.getByRole("link", { name: "View Privacy Policy →" }).click(),
    ]);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  });
});
