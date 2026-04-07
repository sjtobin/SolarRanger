import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession, mockChat } from "./helpers/authenticated";
import { seedJobState } from "./helpers/workflows";

test.describe("Settings GDPR workflow", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockChat(page);
  });

  test("downloads a data portability export", async ({ page }) => {
    await page.route("**/api/v1/users/me/assessments**", async (route) => {
      const url = new URL(route.request().url());
      const offset = Number(url.searchParams.get("offset") ?? "0");

      const batch = offset === 0
        ? [{ id: "assessment-export-1", name: "Export Site" }]
        : [];

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(batch),
      });
    });

    await page.goto("/en/settings/privacy");

    await expect(page.getByRole("heading", { name: "GDPR & Data Privacy" })).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download My Data" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^solarscout-data-\d{4}-\d{2}-\d{2}\.json$/);
  });

  test("requires DELETE confirmation and submits account deletion", async ({ page }) => {
    let cancelledJobId: string | null = null;
    let deletePayload: any = null;

    await page.route("**/api/v1/users/me/assessments**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    });

    await page.route("**/api/jobs/job-delete-1", async (route) => {
      cancelledJobId = "job-delete-1";
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });

    await page.route("**/api/me", async (route) => {
      deletePayload = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });

    await page.route("**/api/v1/auth/logout", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });

    await page.goto("/en/settings/privacy");
    await seedJobState(page, "job-delete-1", "RUNNING");

    const openDeleteModal = page.locator("button:visible").filter({ hasText: /^Delete Account$/ }).first();
    await openDeleteModal.click();

    const dialog = page.locator('[role="alertdialog"]');
    await expect(dialog).toBeVisible();

    const confirmButton = dialog.getByRole("button", { name: "Delete Account" });
    await expect(confirmButton).toBeDisabled();

    await dialog.getByLabel("Type DELETE to confirm:").fill("DELETE");
    await expect(confirmButton).toBeEnabled();
    await confirmButton.click();

    await expect(page).toHaveURL(/\/en\/auth\/login$/);
    expect(cancelledJobId).toBe("job-delete-1");
    expect(deletePayload).toEqual({ confirmation: "DELETE" });
  });
});
