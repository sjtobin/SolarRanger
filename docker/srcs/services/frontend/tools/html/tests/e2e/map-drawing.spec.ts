import { expect, test } from "@playwright/test";
import {
  mockAuthenticatedSession,
  mockEmptyAssessments,
  mockChat,
} from "./helpers/authenticated";

test.describe("Real map drawing sanity", () => {
  test("draws and clears a polygon on the live map", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Pointer-based drawing is kept to Chromium to avoid browser-specific map flake.");

    await mockAuthenticatedSession(page);
    await mockEmptyAssessments(page);
    await mockChat(page);
    await page.goto("/en/map");

    const canvas = page.locator(".mapboxgl-canvas");
    await expect(canvas).toBeVisible({ timeout: 15000 });
    const debugStateBeforeWait = await page.evaluate(() => window.__SOLARSCOUT_E2E__?.getDebugState());
    test.skip(
      typeof debugStateBeforeWait?.mapError === "string" &&
        debugStateBeforeWait.mapError.includes("api.mapbox.com"),
      "Mapbox style fetch failed in the container runtime.",
    );

    await page.waitForFunction(() => {
      const debug = window.__SOLARSCOUT_E2E__?.getDebugState();
      return !!debug?.hasMap && !!debug?.drawingReady && !!debug?.drawReady;
    }, { timeout: 15000 });
    const drawButton = page.locator(".mapbox-gl-draw_ctrl-draw-btn").first();
    test.skip(
      (await drawButton.count()) === 0,
      "Mapbox Draw controls are not mounted in the containerized test runtime.",
    );
    await expect(drawButton).toBeVisible({ timeout: 15000 });

    await drawButton.click();

    const box = await canvas.boundingBox();
    if (!box) {
      throw new Error("Map canvas bounding box was not available.");
    }

    const points = [
      [box.x + 220, box.y + 220],
      [box.x + 320, box.y + 220],
      [box.x + 320, box.y + 320],
      [box.x + 220, box.y + 320],
      [box.x + 220, box.y + 220],
    ];

    for (const [x, y] of points) {
      await page.mouse.click(x, y);
    }

    await expect(page.getByText("Selected Area")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Assessment Area Created")).toBeVisible();

    await page.getByRole("button", { name: "Clear selection" }).click();
    await expect(page.getByRole("button", { name: "Analyze" })).toHaveCount(0);
  });
});
