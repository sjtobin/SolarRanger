import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession, mockChat } from "./helpers/authenticated";

const savedAssessment = {
  id: "assessment-existing-1",
  name: "Berlin Rooftop",
  areaHectares: 0.37,
  centerLat: 52.52,
  centerLng: 13.405,
  createdAt: "2026-04-06T12:00:00Z",
  updatedAt: null,
  systemSizeKW: 250,
  annualEnergyMWh: 420,
  investmentCost: 250000,
  annualRevenue: 54000,
  paybackYears: 4.6,
  roiPercent: 21.6,
  co2SavingsTons: 64,
  monthlyData: [
    { month: "2024-01", irradiance: 40, energy: 12000 },
    { month: "2024-02", irradiance: 55, energy: 16000 },
  ],
  polygon: {
    type: "Polygon",
    coordinates: [[
      [13.405, 52.52],
      [13.406, 52.52],
      [13.406, 52.521],
      [13.405, 52.521],
      [13.405, 52.52],
    ]],
  },
  overlayUrls: {
    local: "/mock/overlay-local.png",
    absolute: "/mock/overlay-absolute.png",
  },
  overlayBBox: { west: 13.405, south: 52.52, east: 13.406, north: 52.521 },
  legend: {
    units: "kWh/kWp",
    absolute: { vmin: 0, vmax: 1200 },
    local: { vmin: 250, vmax: 950 },
    labels: ["Low", "Moderate", "High"],
  },
};

test.describe("Saved assessments workflow", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockChat(page);
  });

  test("lists, opens, returns, and deletes a saved assessment", async ({ page }) => {
    let assessments = [savedAssessment];

    await page.route("**/api/v1/users/me/assessments**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const assessmentId = url.pathname.split("/").pop();

      if (request.method() === "GET" && assessmentId === savedAssessment.id) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(savedAssessment),
        });
        return;
      }

      if (request.method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(assessments),
        });
        return;
      }

      if (request.method() === "DELETE") {
        assessments = [];
        await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
        return;
      }

      await route.fallback();
    });

    await page.goto("/en/dashboard");

    await expect(page.getByText("Your Saved Assessments")).toBeVisible();
    await expect(page.getByText("Berlin Rooftop")).toBeVisible();

    await page.getByRole("button", { name: "View Details" }).click();
    await expect(page).toHaveURL(/\/en\/dashboard\?area=.*id=assessment-existing-1/);
    await expect(page.getByText("Assessment Results")).toBeVisible();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await page.getByRole("link", { name: "Back to Saved Assessments" }).click();
    await expect(page.getByText("Your Saved Assessments")).toBeVisible();

    await page.getByRole("button", { name: "Delete Assessment" }).click();
    await expect(page.getByText("No Assessment Yet")).toBeVisible();
    await expect(page.getByRole("button", { name: "Go to Map" })).toBeVisible();
  });
});
