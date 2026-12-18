import { expect, test } from "@playwright/test";

test("scrolls the full stock directory while mounting a bounded row window", async ({
  page,
}, info) => {
  if (info.project.name === "mobile-chromium") {
    await page.setViewportSize({ width: 320, height: 568 });
  }
  await page.goto("/");
  const viewport = page.getByRole("region", {
    name: "Stock quotes table scroll area",
  });
  const table = viewport.getByRole("table");
  const rows = viewport.getByRole("rowheader");
  const apple = viewport.getByRole("link", { name: "AAPL Apple" });
  const exxon = viewport.getByRole("link", { name: "XOM Exxon Mobil" });
  await expect(table).toHaveAttribute("aria-rowcount", "73");
  await expect(apple).toBeVisible();
  await expect(exxon).toHaveCount(0);
  expect(await rows.count()).toBeLessThanOrEqual(15);
  await expect(page.getByText(/\d+ of 72 rows rendered/)).toBeVisible();
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  const scrollHeight = await viewport.evaluate((element) => {
    const firstRow = element.querySelector("tbody tr[aria-rowindex]");
    const header = element.querySelector("thead");
    if (!firstRow || !header) throw new Error("Expected stock table rows");
    const expected =
      firstRow.getBoundingClientRect().height * 72 +
      header.getBoundingClientRect().height;
    if (element.scrollWidth > element.clientWidth)
      throw new Error("Stock table should fit horizontally");
    if (element.scrollHeight <= element.clientHeight)
      throw new Error("Expected a scrollable stock table");
    if (Math.abs(element.scrollHeight - expected) > 1)
      throw new Error("Spacer and stock rows do not share the same height");
    return element.scrollHeight;
  });
  await apple.focus();
  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(exxon).toBeVisible();
  await expect(apple).toBeFocused();
  await expect(exxon.locator("xpath=ancestor::tr")).toHaveAttribute(
    "aria-rowindex",
    "73",
  );
  expect(await rows.count()).toBeLessThanOrEqual(15);
  expect(await viewport.evaluate((element) => element.scrollHeight)).toBe(
    scrollHeight,
  );

  await viewport.focus();
  await expect(apple).toHaveCount(0);
  await expect
    .poll(() =>
      viewport.evaluate((element) => {
        const header = element.querySelector("thead th");
        return Math.abs(
          (header?.getBoundingClientRect().top ?? 0) -
            element.getBoundingClientRect().top,
        );
      }),
    )
    .toBeLessThanOrEqual(1);
  await page.screenshot({
    path: info.outputPath("market-virtualized-end.png"),
  });
  await viewport.press("Home");
  await expect(apple).toBeInViewport();
  await expect(exxon).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search" }).fill("walmart");
  await expect(page.getByText("1 stock shown")).toBeVisible();
  const walmart = viewport.getByRole("link", { name: "WMT Walmart" });
  await expect(walmart).toBeInViewport();
  await walmart.click();
  await expect(page.getByRole("heading", { name: "Walmart" })).toBeVisible();
  await expect(page.locator("#chart-reading")).toContainText("$");
});

test("browses real REST data, switches chart periods, and persists a watchlist", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Market overview" }),
  ).toBeVisible();
  await expect(page.getByText("Simulated data")).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "72 stocks shown" }),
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
