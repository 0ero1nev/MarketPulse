import { expect, test } from "@playwright/test";

test("browses real REST data, switches chart periods, and persists a watchlist", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Market overview" }),
  ).toBeVisible();
  await expect(page.getByText("Simulated market data")).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "12 stocks shown" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("searchbox", { name: "Search" }).fill("apple");
  await expect(page.getByText("1 stock shown")).toBeVisible();
  const stockCell = page.getByRole("rowheader", { name: "AAPL Apple" });
  const cell = await stockCell.boundingBox();
  if (!cell) throw new Error("Expected the AAPL stock cell to be visible");
  await page.mouse.click(cell.x + cell.width - 5, cell.y + cell.height / 2);
  await expect(
    page.getByRole("heading", { name: "Apple", exact: true }),
  ).toBeVisible();
  const chart = page.getByRole("figure", { name: "AAPL price chart" });
  await expect(chart.locator("canvas").first()).toBeVisible();
  await expect(chart.locator("#chart-reading")).toContainText("$");
  await expect(
    page.getByRole("button", { name: "1D", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  const history = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/stocks/AAPL/history?range=1Y") &&
      response.ok(),
  );
  await page.getByRole("button", { name: "1Y", exact: true }).click();
  await history;
  await expect(chart.locator("#chart-reading")).toContainText("UTC");
  await expect(page).toHaveURL(/\/stocks\/AAPL\?range=1Y$/);
  await expect(
    page.getByRole("button", { name: "1Y", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const reading = await chart.locator("#chart-reading").innerText();
  await chart.press("Home");
  await expect(chart.locator("#chart-reading")).not.toHaveText(reading);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Watch AAPL" }).click();
  await expect(
    page.getByRole("button", { name: "Watch AAPL" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Watchlist", exact: true }).click();
  await expect(page.getByRole("link", { name: "AAPL Apple" })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Watch AAPL" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Watch AAPL" }).click();
  await expect(page.getByText("Your watchlist is empty")).toBeVisible();
});

test("recovers chart history independently when the history request fails", async ({
  page,
}) => {
  const endpoint = "**/api/stocks/BRK.B/history?range=1M";
  await page.route(endpoint, (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: "INVALID_REQUEST", message: "Fixture error" } },
    }),
  );
  await page.goto("/stocks/BRK.B?range=1M");
  await expect(
    page.getByRole("heading", { name: "Berkshire Hathaway", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toContainText(
    "Price history couldn't load",
  );
  await page.unroute(endpoint);
  await page.getByRole("button", { name: "Retry chart" }).click();
  await expect(
    page
      .getByRole("figure", { name: "BRK.B price chart" })
      .locator("#chart-reading"),
  ).toContainText("UTC");
});
