import { expect, test } from "@playwright/test";
import {
  mockAuthenticatedSession,
  mockEmptyAssessments,
  mockChat,
} from "./helpers/authenticated";
import {
  invalidPolygon,
  outOfBoundsPolygon,
  tooLargePolygon,
  tooNarrowPolygon,
  tooSmallPolygon,
  validateCandidatePolygon,
  validPolygon,
  warningPolygon,
} from "./helpers/workflows";

test.describe("AOI validation workflow", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockEmptyAssessments(page);
    await mockChat(page);
    await page.goto("/en/map");
  });

  test("accepts a valid polygon and shows the analysis panel", async ({ page }) => {
    const result = await validateCandidatePolygon(page, validPolygon);

    expect(result).toMatchObject({ accepted: true, errorKey: null });
    await expect(page.getByText("Selected Area")).toBeVisible();
    await expect(page.getByRole("button", { name: "Analyze" })).toBeVisible();
  });

  test("rejects a polygon that is too small", async ({ page }) => {
    const result = await validateCandidatePolygon(page, tooSmallPolygon);

    expect(result).toMatchObject({ accepted: false, errorKey: "areaTooSmall" });
    await expect(page.getByText("Area too small")).toBeVisible();
    await expect(page.getByRole("button", { name: "Analyze" })).toHaveCount(0);
  });

  test("rejects a polygon that is too large", async ({ page }) => {
    const result = await validateCandidatePolygon(page, tooLargePolygon);

    expect(result).toMatchObject({ accepted: false, errorKey: "areaTooLarge" });
    await expect(page.getByText("Area too large")).toBeVisible();
    await expect(page.getByRole("button", { name: "Analyze" })).toHaveCount(0);
  });

  test("rejects a polygon that is too narrow", async ({ page }) => {
    const result = await validateCandidatePolygon(page, tooNarrowPolygon);

    expect(result).toMatchObject({ accepted: false, errorKey: "areaTooNarrow" });
    await expect(page.getByText("Area shape too narrow")).toBeVisible();
    await expect(page.getByRole("button", { name: "Analyze" })).toHaveCount(0);
  });

  test("rejects an invalid polygon", async ({ page }) => {
    const result = await validateCandidatePolygon(page, invalidPolygon);

    expect(result).toMatchObject({ accepted: false, errorKey: "invalidPolygon" });
    await expect(page.getByText("Invalid Polygon")).toBeVisible();
  });

  test("rejects an out-of-bounds polygon", async ({ page }) => {
    const result = await validateCandidatePolygon(page, outOfBoundsPolygon);

    expect(result).toMatchObject({ accepted: false, errorKey: "invalidArea" });
    await expect(page.getByText("Invalid Area")).toBeVisible();
  });

  test("warns but accepts a small polygon above the minimum size", async ({ page }) => {
    const result = await validateCandidatePolygon(page, warningPolygon);

    expect(result).toMatchObject({ accepted: true, warningKey: "smallAreaDetected" });
    await expect(page.getByText("Small area detected")).toBeVisible();
    await expect(page.getByRole("button", { name: "Analyze" })).toBeVisible();
  });
});
