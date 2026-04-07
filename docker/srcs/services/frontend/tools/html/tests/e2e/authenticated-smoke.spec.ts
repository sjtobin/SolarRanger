import { expect, test } from "@playwright/test";
import {
  mockAuthenticatedSession,
  mockEmptyAssessments,
  mockChat,
} from "./helpers/authenticated";

test.describe("Authenticated smoke coverage", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockEmptyAssessments(page);
    await mockChat(page);
  });

  test("dashboard renders authenticated empty state", async ({ page }) => {
    await page.goto("/en/dashboard");

    await expect(page).toHaveURL(/\/en\/dashboard$/);
    await expect(page.getByText("No Assessment Yet")).toBeVisible();
    await expect(
      page.getByText("You haven't analyzed any sites yet. Draw a polygon on the map to start your first solar potential assessment."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Go to Map" })).toBeVisible();
  });

  test("map page renders authenticated analysis shell", async ({ page }) => {
    await page.goto("/en/map");

    await expect(page).toHaveURL(/\/en\/map$/);
    await expect(page.getByRole("heading", { name: "Map & Analysis" })).toBeVisible();
  });

  test("chat sheet opens for an authenticated user", async ({ page }) => {
    await page.goto("/en/dashboard");

    await page.locator('button[title="SolarAssistant"]:visible').first().click();

    await expect(page.getByText("AI-powered solar energy assistant")).toBeVisible();
    await expect(page.getByPlaceholder("Ask about solar energy...")).toBeVisible();
    await expect(page.locator("form button[type='submit']")).toBeDisabled();
  });
});
