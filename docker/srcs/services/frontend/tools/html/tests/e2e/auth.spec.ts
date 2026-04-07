import { expect, test } from "@playwright/test";

test.describe("Authentication", () => {
  test("redirects unauthenticated protected-route access to login and preserves next", async ({ page }) => {
    await page.goto("/en/map");

    await expect(page).toHaveURL(/\/en\/auth\/login\?next=%2Fen%2Fmap/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByText("Please enter your details to sign in.")).toBeVisible();
  });

  test("shows client-side validation on the login form", async ({ page }) => {
    await page.goto("/en/auth/login");

    await page.getByRole("button", { name: "Log In" }).click();

    await expect(page.getByText("Invalid email address")).toBeVisible();
    await expect(page.getByText("Password must be at least 8 characters")).toBeVisible();
  });

  test("shows client-side validation on the registration form", async ({ page }) => {
    await page.goto("/en/auth/register");

    await page.getByLabel("Full Name").fill("Alex");
    await page.getByLabel("Email").fill("alex@example.com");
    await page.getByLabel(/^Password$/).fill("12345678");
    await page.getByLabel(/^Confirm Password$/).fill("abcdefgh");
    await page.getByRole("button", { name: "Create Account" }).click();

    await expect(page.getByText("Passwords don't match")).toBeVisible();
    await expect(page.getByText("You must accept the terms and conditions")).toBeVisible();
  });
});
