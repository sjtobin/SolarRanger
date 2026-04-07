import type { Page } from "@playwright/test";

const mockUser = {
  id: "e2e-user-1",
  email: "alex@example.com",
  fullName: "Alex Solar",
  avatarUrl: null,
  role: "admin",
};

export async function mockAuthenticatedSession(page: Page): Promise<void> {
  await page.context().addCookies([
    {
      name: "auth_token",
      value: "mock_jwt_e2e",
      domain: "frontend",
      path: "/",
      httpOnly: false,
      secure: false,
      sameSite: "Lax",
    },
  ]);

  await page.route("**/api/v1/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(mockUser),
    });
  });
}

export async function mockEmptyAssessments(page: Page): Promise<void> {
  await page.route("**/api/v1/users/me/assessments**", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    });
  });
}

export async function mockChat(page: Page): Promise<void> {
  await page.route("**/api/chat/history/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });

  await page.route("**/api/chat", async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: 'data: {"token":"Hello from Playwright."}\n\ndata: {"done":true}\n\n',
    });
  });
}
