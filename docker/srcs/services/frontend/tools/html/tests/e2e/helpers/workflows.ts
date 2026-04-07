import type { Page } from "@playwright/test";
import type { Polygon } from "geojson";

export const validPolygon: Polygon = {
  type: "Polygon" as const,
  coordinates: [[
    [13.405, 52.52],
    [13.406, 52.52],
    [13.406, 52.521],
    [13.405, 52.521],
    [13.405, 52.52],
  ]],
};

export const tooLargePolygon: Polygon = {
  type: "Polygon",
  coordinates: [[
    [13.1, 52.1],
    [13.6, 52.1],
    [13.6, 52.6],
    [13.1, 52.6],
    [13.1, 52.1],
  ]],
};

export const tooSmallPolygon: Polygon = {
  type: "Polygon",
  coordinates: [[
    [13.405, 52.52],
    [13.40514, 52.52],
    [13.40514, 52.52008],
    [13.405, 52.52008],
    [13.405, 52.52],
  ]],
};

export const tooNarrowPolygon: Polygon = {
  type: "Polygon",
  coordinates: [[
    [13.405, 52.52],
    [13.40503, 52.52],
    [13.40503, 52.52018],
    [13.405, 52.52018],
    [13.405, 52.52],
  ]],
};

export const warningPolygon: Polygon = {
  type: "Polygon",
  coordinates: [[
    [13.405, 52.52],
    [13.40532, 52.52],
    [13.40532, 52.5202],
    [13.405, 52.5202],
    [13.405, 52.52],
  ]],
};

export const invalidPolygon: Polygon = {
  type: "Polygon",
  coordinates: [[
    [13.405, 52.52],
    [13.407, 52.52],
    [13.406, 52.522],
    [13.405, 52.521],
  ]],
};

export const outOfBoundsPolygon: Polygon = {
  type: "Polygon",
  coordinates: [[
    [2.34, 48.85],
    [2.35, 48.85],
    [2.35, 48.86],
    [2.34, 48.86],
    [2.34, 48.85],
  ]],
};

async function waitForE2EBridge(page: Page): Promise<void> {
  await page.waitForFunction(() => typeof window.__SOLARSCOUT_E2E__ !== "undefined");
}

export async function acceleratePolling(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const originalSetInterval = window.setInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: any[]) => {
      const adjusted = timeout === 5000 ? 50 : timeout;
      return originalSetInterval(handler, adjusted, ...args);
    }) as typeof window.setInterval;
  });
}

export async function seedSelectedPolygon(page: Page, areaHectares = 0.25): Promise<void> {
  await waitForE2EBridge(page);
  await page.evaluate(
    ({ polygon, area }) => {
      window.__SOLARSCOUT_E2E__?.setSelectedPolygon(polygon, area);
    },
    { polygon: validPolygon, area: areaHectares },
  );
}

export async function seedJobState(page: Page, jobId: string, status: string): Promise<void> {
  await waitForE2EBridge(page);
  await page.evaluate(
    ({ currentJobId, currentStatus }) => {
      window.__SOLARSCOUT_E2E__?.setJobState(currentJobId, currentStatus);
    },
    { currentJobId: jobId, currentStatus: status },
  );
}

export async function validateCandidatePolygon(page: Page, polygon: Polygon) {
  await waitForE2EBridge(page);
  return page.evaluate(
    ({ candidate }) => window.__SOLARSCOUT_E2E__?.validateCandidatePolygon(candidate),
    { candidate: polygon },
  );
}
