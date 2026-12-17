import { expect, test, type Locator, type Page } from "@playwright/test";

function gate() {
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { release, wait };
}

async function noOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    )
    .toBeLessThanOrEqual(0);
}

async function box(locator: Locator) {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error("Expected visible layout bounds");
  return bounds;
}

test("shows a startup shell, recovers from a failed entry script, and keeps navigation through a lazy route", async ({
  page,
}, info) => {
  const entry = gate();
  const entryPath = /\/assets\/index-[^/]+\.js$/;
  await page.route(
    entryPath,
    async (route) => {
      await entry.wait;
      await route.abort();
    },
    { times: 1 },
  );
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("status")).toHaveText("Starting MarketPulse…");
  await page.screenshot({ path: info.outputPath("startup.png") });
  entry.release();
  await expect(page.getByRole("alert")).toHaveText(
    "MarketPulse couldn't start",
  );
  await page.getByRole("link", { name: "Reload page" }).click();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();

  const chunk = gate();
  await page.route(
    /\/assets\/portfolio-page-[^/]+\.js$/,
    async (route) => {
      await chunk.wait;
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByRole("link", { name: "Portfolio", exact: true }).click();
  await expect(page.getByText("Opening portfolio…")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("portfolio-route-loading.png"),
    fullPage: true,
  });
  chunk.release();
  await expect(page.getByRole("alert")).toHaveText("This page couldn't open");
  await page.getByRole("button", { name: "Reload page" }).click();
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toBeEnabled();
});

test("retains market rows during refresh and matches the initial directory layout across viewport sizes", async ({
  page,
}, info) => {
  const initial = gate();
  const refresh = gate();
  let requests = 0;
  await page.route("**/api/stocks", async (route) => {
    requests++;
    if (requests === 1) await initial.wait;
    if (requests === 2) await refresh.wait;
    await route.continue();
  });
  const viewports = info.project.name.startsWith("desktop")
    ? [
        [768, 1024],
        [1024, 768],
        [1920, 1080],
        [1440, 900],
      ]
    : [
        [320, 568],
        [375, 812],
        [430, 932],
        [390, 844],
      ];

  const [captureWidth = 1440, captureHeight = 900] = viewports.at(-1) ?? [];
  await page.setViewportSize({ width: captureWidth, height: captureHeight });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByText("Loading market data…")).toBeVisible();
  const directory = page
    .locator(".panel")
    .filter({ has: page.locator(".market-table") });
  const row = directory.locator("tbody tr").first();
  const positions = new Map<
    number | undefined,
    { panel: number; row: number; height: number }
  >();
  await page.screenshot({
    path: info.outputPath("market-loading.png"),
    scale: "css",
  });
  for (const [width = 0, height = 0] of viewports) {
    await page.setViewportSize({ width, height });
    await noOverflow(page);
    const bounds = await box(row);
    positions.set(width, {
      panel: (await box(directory)).y,
      row: bounds.y,
      height: bounds.height,
    });
  }
  await expect(directory.locator(".skeleton").first()).toHaveCSS(
    "animation-name",
    "none",
  );

  initial.release();
  await expect(page.getByRole("link", { name: "AAPL Apple" })).toBeVisible();
  for (const [width = 0, height = 0] of viewports) {
    await page.setViewportSize({ width, height });
    await noOverflow(page);
    const before = positions.get(width);
    if (!before) throw new Error("Expected loading geometry");
    const bounds = await box(row);
    expect(Math.abs((await box(directory)).y - before.panel)).toBeLessThan(5);
    expect(Math.abs(bounds.y - before.row)).toBeLessThan(8);
    expect(Math.abs(bounds.height - before.height)).toBeLessThan(4);
  }
  await page.screenshot({
    path: info.outputPath("market-loaded.png"),
    scale: "css",
  });

  const button = page.getByRole("button", { name: "Refresh data" });
  const before = await box(button);
  const beforeRefresh = await box(row);
  await button.click();
  const refreshing = page.getByRole("button", { name: "Refreshing…" });
  await expect(refreshing).toBeDisabled();
  expect(await box(refreshing)).toEqual(before);
  expect(await box(row)).toEqual(beforeRefresh);
  await expect(page.getByRole("link", { name: "AAPL Apple" })).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("market-refreshing.png") });
  refresh.release();
  await expect(button).toBeEnabled();
  await expect(page.getByText("Refreshing market data…")).toHaveCount(0);
});

test("keeps the watchlist and portfolio local data usable during requests", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    localStorage.setItem("marketpulse.watchlist.v1", JSON.stringify(["AAPL"]));
    localStorage.setItem(
      "marketpulse.portfolio.v1",
      JSON.stringify([
        {
          id: "3ed99da0-a99f-4ed3-9922-3cb572f5aeb7",
          symbol: "AAPL",
          side: "BUY",
          quantity: "2",
          price: "100",
          executedAt: Date.now() - 86_400_000,
        },
      ]),
    );
  });
  const watchlist = gate();
  await page.route(
    "**/api/stocks",
    async (route) => {
      await watchlist.wait;
      await route.fulfill({ status: 403, body: "unavailable" });
    },
    { times: 1 },
  );
  await page.goto("/watchlist");
  await expect(page.getByText("Loading watchlist quotes…")).toBeVisible();
  await expect(page.getByText("1 saved stock")).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("watchlist-loading.png") });
  watchlist.release();
  await expect(page.getByRole("alert")).toHaveText(
    "Watchlist quotes couldn't load",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: "AAPL Apple" })).toBeVisible();

  const prices = gate();
  const history = gate();
  await page.route("**/api/stocks", async (route) => {
    await prices.wait;
    await route.continue();
  });
  await page.route("**/api/stocks/AAPL/history?range=1D", async (route) => {
    await history.wait;
    await route.continue();
  });
  await page.goto("/portfolio");
  await expect(page.getByText("Loading portfolio prices…")).toBeVisible();
  await expect(page.getByText("Loading portfolio history…")).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Recorded transactions, latest first" }),
  ).toBeVisible();
  const skeleton = page.getByText("Holdings", { exact: true });
  const before = await box(skeleton);
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toBeDisabled();
  await noOverflow(page);
  await page.screenshot({
    path: info.outputPath("portfolio-loading.png"),
    fullPage: true,
  });

  prices.release();
  history.release();
  await expect(
    page.getByRole("table", { name: "Current stock holdings in US dollars" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toBeEnabled();
  await expect(page.getByText("Loading portfolio history…")).toHaveCount(0);
  expect(
    Math.abs(
      (await box(page.getByRole("heading", { name: "Holdings" }))).y - before.y,
    ),
  ).toBeLessThan(8);
  await noOverflow(page);
  await page.screenshot({
    path: info.outputPath("portfolio-loaded.png"),
    fullPage: true,
  });
});

test("clears the previous chart during a slow range change and recovers from failure and empty history", async ({
  page,
}, info) => {
  const profile = gate();
  await page.route(
    "**/api/stocks/AAPL",
    async (route) => {
      await profile.wait;
      await route.continue();
    },
    { times: 1 },
  );
  const failedRange = gate();
  await page.route(
    "**/api/stocks/AAPL/history?range=1M",
    async (route) => {
      await failedRange.wait;
      await route.fulfill({ status: 403, body: "unavailable" });
    },
    { times: 1 },
  );
  await page.goto("/stocks/AAPL");
  await expect(page.getByText("Loading stock details…")).toBeVisible();
  const chartPanel = page.locator(".history-panel");
  const plot = chartPanel.locator(".chart-plot");
  const before = await box(plot);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("detail-loading.png") });
  profile.release();

  const chart = page.getByRole("figure", { name: "AAPL price chart" });
  await expect(chart.locator("#chart-reading")).toBeVisible();
  await expect(chart.locator("canvas").first()).toBeVisible();
  const loaded = await box(plot);
  expect(Math.abs(loaded.y - before.y)).toBeLessThan(8);
  expect(loaded.height).toBe(before.height);
  await page.screenshot({ path: info.outputPath("detail-loaded.png") });

  const ranges = page.getByRole("group", { name: "Chart range" });
  await ranges.getByRole("button", { name: "1M" }).click();
  await expect(chart.getByText("Loading price history…")).toBeVisible();
  await expect(ranges.getByRole("button", { name: "1M" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(chart.locator("#chart-reading")).toHaveCount(0);
  await expect(chart.locator("canvas").first()).toBeHidden();
  expect(await box(plot)).toEqual(loaded);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("chart-range-loading.png") });
  failedRange.release();
  await expect(chart.getByRole("alert")).toHaveText(
    "Price history couldn't load",
  );
  const retry = chart.getByRole("button", { name: "Retry chart" });
  await expect(retry).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath("chart-error.png") });
  await retry.click();
  await expect(chart.locator("#chart-reading")).toBeVisible();

  await page.route("**/api/stocks/AAPL/history?range=3M", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), candles: [] },
    });
  });
  await ranges.getByRole("button", { name: "3M" }).click();
  await expect(chart.getByText("No price history in this range")).toBeVisible();
  await expect(chart.locator("#chart-reading")).toHaveCount(0);
  await expect(chart.locator("canvas").first()).toBeHidden();

  const nextStock = gate();
  await page.route("**/api/stocks/MSFT/history?range=1D", async (route) => {
    await nextStock.wait;
    await route.continue();
  });
  await page.getByRole("link", { name: "← Market" }).click();
  await page.getByRole("link", { name: "MSFT Microsoft" }).click();
  const nextChart = page.getByRole("figure", { name: "MSFT price chart" });
  await expect(nextChart.getByText("Loading price history…")).toBeVisible();
  await expect(nextChart.locator("#chart-reading")).toHaveCount(0);
  await expect(chart).toHaveCount(0);
  nextStock.release();
  await expect(nextChart.locator("#chart-reading")).toBeVisible();
});
