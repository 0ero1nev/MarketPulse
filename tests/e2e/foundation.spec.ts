import { expect, test } from "@playwright/test";

test("serves the production foundation at the viewport size", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("MarketPulse");
  await expect(
    page.getByRole("heading", { name: "MarketPulse" }),
  ).toBeVisible();
  await expect(page.getByText(/simulated market data/i)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
