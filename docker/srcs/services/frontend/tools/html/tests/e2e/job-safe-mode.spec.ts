import { expect, test } from "@playwright/test";
import {
  mockAuthenticatedSession,
  mockEmptyAssessments,
  mockChat,
} from "./helpers/authenticated";
import { acceleratePolling, seedSelectedPolygon } from "./helpers/workflows";

test.describe("Job safe mode workflow", () => {
  test.beforeEach(async ({ page }) => {
    await acceleratePolling(page);
    await mockAuthenticatedSession(page);
    await mockEmptyAssessments(page);
    await mockChat(page);
  });

  test("falls back to safe mode results after a failed retry", async ({ page }) => {
    let submitCount = 0;

    await page.route("**/api/jobs", async (route) => {
      if (route.request().method() !== "POST") {
        await route.fallback();
        return;
      }

      submitCount += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          job_id: `job-safe-${submitCount}`,
          status: "QUEUED",
        }),
      });
    });

    await page.route("**/api/jobs/job-safe-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          job_id: "job-safe-1",
          status: "FAILED",
          error_message: "No valid raster pixels remained after masking.",
        }),
      });
    });

    await page.route("**/api/jobs/job-safe-2", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          job_id: "job-safe-2",
          status: "FAILED",
          error_message: "No valid raster pixels remained after masking.",
        }),
      });
    });

    await page.goto("/en/map");
    await seedSelectedPolygon(page);

    await page.getByRole("button", { name: "Analyze" }).click();
    await expect(page.getByText("Analysis failed. Please try again.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();

    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByText("Job status: SUCCEEDED")).toBeVisible();

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/en\/dashboard$/);
    await expect(page.getByText("Assessment Results")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save Assessment" })).toBeVisible();
  });
});
