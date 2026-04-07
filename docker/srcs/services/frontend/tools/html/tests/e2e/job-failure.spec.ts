import { expect, test } from "@playwright/test";
import {
  mockAuthenticatedSession,
  mockEmptyAssessments,
  mockChat,
} from "./helpers/authenticated";
import { acceleratePolling, seedSelectedPolygon } from "./helpers/workflows";

test.describe("Job failure workflow", () => {
  test.beforeEach(async ({ page }) => {
    await acceleratePolling(page);
    await mockAuthenticatedSession(page);
    await mockEmptyAssessments(page);
    await mockChat(page);
  });

  test("shows the backend error message when analysis fails", async ({ page }) => {
    await page.route("**/api/jobs", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ job_id: "job-fail-1", status: "QUEUED" }),
      });
    });

    await page.route("**/api/jobs/job-fail-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          job_id: "job-fail-1",
          status: "FAILED",
          error_message: "AOI too small or contains no usable raster data at source resolution.",
        }),
      });
    });

    await page.goto("/en/map");
    await seedSelectedPolygon(page);

    await page.getByRole("button", { name: "Analyze" }).click();

    await expect(page.getByText("Analysis failed. Please try again.")).toBeVisible();
    await expect(
      page.getByText("AOI too small or contains no usable raster data at source resolution."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  });
});
