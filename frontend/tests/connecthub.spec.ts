import { test, expect } from "@playwright/test";

test("homepage loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/ConnectHub/);
});

test("login page loads", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator('input[type="password"]'))
    .toBeVisible();
});

test("manifest is available", async ({ request }) => {
  const response = await request.get(
    "/manifest.webmanifest"
  );

  expect(response.ok()).toBeTruthy();

  const manifest = await response.json();
  expect(manifest.name).toBe("ConnectHub");
});

test("PWA icons are available", async ({ request }) => {
  for (const size of [192, 512]) {
    const response = await request.get(
      `/icons/icon-${size}.png`
    );

    expect(response.ok()).toBeTruthy();
  }
});

test("offline page is available", async ({ page }) => {
  await page.goto("/offline.html");

  await expect(
    page.getByRole("heading", {
      name: "You're Offline",
    })
  ).toBeVisible();
});