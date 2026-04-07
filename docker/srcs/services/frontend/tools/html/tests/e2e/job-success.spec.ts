import { expect, test } from "@playwright/test";
import {
  mockAuthenticatedSession,
  mockEmptyAssessments,
  mockChat,
} from "./helpers/authenticated";
import { acceleratePolling, seedSelectedPolygon, validPolygon } from "./helpers/workflows";

test.describe("Job success workflow", () => {
  test.beforeEach(async ({ page }) => {
    await acceleratePolling(page);
    await mockAuthenticatedSession(page);
    await mockChat(page);
  });

  test("analyzes an area, shows dashboard results, saves, lists, and deletes an assessment", async ({ page }) => {
    let assessmentList: any[] = [];
    let jobStatusCallCount = 0;

    await page.route("**/api/jobs", async (route) => {
      if (route.request().method() !== "POST") {
        await route.fallback();
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ job_id: "job-success-1", status: "QUEUED" }),
      });
    });

    await page.route("**/api/jobs/job-success-1", async (route) => {
      jobStatusCallCount += 1;
      const status = jobStatusCallCount === 1 ? "RUNNING" : "SUCCEEDED";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ job_id: "job-success-1", status }),
      });
    });

    await page.route("**/api/jobs/job-success-1/results", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          artifacts: [
            { name: "overlay_local.png", download_url: "/mock/overlay-local.png" },
            { name: "overlay_absolute.png", download_url: "/mock/overlay-absolute.png" },
          ],
          metadata: {
            bbox_display_4326: { west: 13.405, south: 52.52, east: 13.406, north: 52.521 },
            legend: {
              units: "kWh/kWp",
              absolute: { vmin: 0, vmax: 1200 },
              local: { vmin: 250, vmax: 950 },
              labels: ["Low", "Moderate", "High"],
            },
          },
          stats: {
            business: {
              system: { system_size_kwp: 250 },
              assumptions: { pr: 0.82 },
              annual: {
                energy_kwh: 420000,
                h_kwh_m2: 1150,
                cost_eur: 250000,
                revenue_eur: 54000,
                payback_years: 4.6,
                roi_percent: 21.6,
                co2_savings_kg: 64000,
              },
              monthly: [
                { month: "2024-01", h_kwh_m2: 40, e_kwh: 12000 },
                { month: "2024-02", h_kwh_m2: 55, e_kwh: 16000 },
                { month: "2024-03", h_kwh_m2: 82, e_kwh: 27000 },
                { month: "2024-04", h_kwh_m2: 110, e_kwh: 36000 },
                { month: "2024-05", h_kwh_m2: 138, e_kwh: 47000 },
                { month: "2024-06", h_kwh_m2: 152, e_kwh: 51000 },
                { month: "2024-07", h_kwh_m2: 158, e_kwh: 54000 },
                { month: "2024-08", h_kwh_m2: 141, e_kwh: 48000 },
                { month: "2024-09", h_kwh_m2: 109, e_kwh: 36000 },
                { month: "2024-10", h_kwh_m2: 74, e_kwh: 25000 },
                { month: "2024-11", h_kwh_m2: 45, e_kwh: 14000 },
                { month: "2024-12", h_kwh_m2: 36, e_kwh: 9000 },
              ],
            },
          },
        }),
      });
    });

    await page.route("**/api/v1/users/me/assessments**", async (route) => {
      const request = route.request();

      if (request.method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(assessmentList),
        });
        return;
      }

      if (request.method() === "POST") {
        const payload = request.postDataJSON();
        const savedAssessment = {
          id: "assessment-1",
          name: payload.name || "Berlin Solar Site",
          areaHectares: payload.areaHectares,
          centerLat: payload.centerLat,
          centerLng: payload.centerLng,
          createdAt: "2026-04-06T12:00:00Z",
          updatedAt: null,
          systemSizeKW: payload.systemSizeKW,
          annualEnergyMWh: payload.annualEnergyMWh,
          investmentCost: payload.investmentCost,
          annualRevenue: payload.annualRevenue,
          paybackYears: payload.paybackYears,
          roiPercent: payload.roiPercent,
          co2SavingsTons: payload.co2SavingsTons,
          monthlyData: payload.monthlyData,
          polygon: payload.polygon ?? validPolygon,
          overlayUrls: payload.overlayUrls,
          overlayBBox: payload.overlayBBox,
          legend: payload.legend,
        };
        assessmentList = [savedAssessment];

        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(savedAssessment),
        });
        return;
      }

      if (request.method() === "DELETE") {
        assessmentList = [];
        await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
        return;
      }

      await route.fallback();
    });

    await page.goto("/en/map");
    await seedSelectedPolygon(page);

    await expect(page.getByRole("button", { name: "Analyze" })).toBeVisible();
    await page.getByRole("button", { name: "Analyze" }).click();

    await expect(page.getByText("Job status: SUCCEEDED")).toBeVisible();

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/en\/dashboard$/);
    await expect(page.getByText("Assessment Results")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save Assessment" })).toBeVisible();

    await page.getByRole("button", { name: "Save Assessment" }).click();

    await expect(page).toHaveURL(/\/en\/dashboard\?id=assessment-1/);
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await page.getByRole("link", { name: /Back to Saved Assessments/i }).click();
    await expect(page.getByText("Your Saved Assessments")).toBeVisible();
    await expect(page.getByRole("button", { name: "View Details" })).toBeVisible();

    await page.getByRole("button", { name: "Delete Assessment" }).click();
    await expect(page.getByText("No Assessment Yet")).toBeVisible();
  });
});
