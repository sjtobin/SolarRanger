import { expect, test } from "@playwright/test";

for (const locale of ["en", "de", "fr"] as const) {
  test(`sets html lang on the legal pages for ${locale}`, async ({ page }) => {
    await page.goto(`/${locale}/privacy`);

    await expect(page.locator("html")).toHaveAttribute("lang", locale);
  });
}
