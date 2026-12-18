import { expect, test, type WebSocketRoute } from "@playwright/test";

test("keeps unusually wide quotes inside their columns at 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.routeWebSocket("**/ws", () => {});
  await page.route("**/api/stocks", (route) =>
    route.fulfill({
      json: {
        streamId: "94040cef-e9d1-4ff8-b6e6-ec7431045cf8",
        simulated: true,
        stocks: [
          {
            stock: {
              symbol: "LONGTICKER",
              name: "International Multinational Telecommunications Corporation",
              exchange: "NYSE",
              sector: "Technology",
              currency: "USD",
            },
            quote: {
              symbol: "LONGTICKER",
              priceCents: 123456789,
              previousCloseCents: 101,
              sequence: 1,
              asOfMs: 1770000000000,
            },
          },
        ],
      },
    }),
  );
  await page.goto("/");
  const row = page.getByRole("row").filter({ hasText: "LONGTICKER" });
  await expect(row).toContainText("$1,234,567.89");
  await expect(row).toContainText("+122,234,344.55%");
  const cells = row.locator("th, td");
  expect(
    await cells.evaluateAll((elements) =>
      elements.every((cell) => {
        const bounds = cell.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(cell);
        return [...range.getClientRects()].every(
          (rect) => rect.left >= bounds.left && rect.right <= bounds.right,
        );
      }),
    ),
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  const viewport = page.getByRole("region", {
    name: "Stock quotes table scroll area",
  });
  expect(
    await viewport.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    ),
  ).toBe(0);
  await row.getByRole("button", { name: "Watch LONGTICKER" }).click();
  await expect(
    row.getByRole("button", { name: "Watch LONGTICKER" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("keeps keyboard focus in context and sizes chart controls for touch", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const sort = page.getByRole("combobox", { name: "Sort by" });
  await page.getByRole("searchbox").focus();
  await page.keyboard.press("Tab");
  await expect(sort).toBeFocused();
  await expect(sort).toHaveCSS("appearance", "base-select");
  await expect(sort).toHaveCSS("align-items", "center");
  await expect(sort).toHaveCSS("outline-offset", "-2px");
  await page.keyboard.press("Space");
  await expect
    .poll(() => sort.evaluate((select) => select.matches(":open")))
    .toBe(true);
  const picker = await sort.evaluate((select) => {
    const style = getComputedStyle(select, "::picker(select)");
    const field = select.getBoundingClientRect();
    const option = select.querySelector("option")!.getBoundingClientRect();
    return {
      background: style.backgroundColor,
      border: style.borderTopWidth,
      leftInset: Math.round(option.left - field.left),
      rightInset: Math.round(field.right - option.right),
    };
  });
  expect(picker).toEqual({
    background: "rgb(255, 253, 245)",
    border: "2px",
    leftInset: 6,
    rightInset: 6,
  });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(sort).toHaveValue("company");
  await sort.click();
  await expect
    .poll(() => sort.evaluate((select) => select.matches(":open")))
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => sort.evaluate((select) => select.matches(":open")))
    .toBe(false);
  await expect(sort).toBeFocused();

  await page.getByRole("searchbox", { name: "Search" }).fill("AAPL");
  await page.getByRole("button", { name: "Watch AAPL" }).press("Space");
  await page.getByRole("link", { name: "Watchlist", exact: true }).click();
  const saved = page.getByRole("region", { name: "Saved stocks" });
  await expect(saved).toBeVisible();
  await saved.getByRole("button", { name: "Watch AAPL" }).press("Enter");
  await expect(page.getByText("Your watchlist is empty")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Watchlist" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Browse market" })).toBeFocused();

  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/stocks/BRK.B?range=1Y");
  const chart = page.getByRole("figure", { name: "BRK.B price chart" });
  const reading = chart.locator("#chart-reading");
  await expect(reading).toContainText("UTC");
  await expect(
    page.getByRole("group", { name: "Chart range" }).getByRole("button"),
  ).toHaveCount(6);
  expect(
    await page
      .getByRole("group", { name: "Chart range" })
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.every((button) => {
          const { height, width } = button.getBoundingClientRect();
          return width >= 44 && height >= 44;
        }),
      ),
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );

  const latest = await reading.locator("time").getAttribute("datetime");
  const attribution = chart.getByRole("link", {
    name: "TradingView",
    exact: true,
  });
  const plot = chart.locator(".chart-plot");
  await expect(attribution).toHaveAttribute(
    "href",
    "https://www.tradingview.com/",
  );
  await expect(attribution).toHaveAttribute("target", "_blank");
  await expect(plot.locator("a")).toHaveCount(0);
  const attributionBounds = await attribution.boundingBox();
  const plotBounds = await plot.boundingBox();
  if (!attributionBounds || !plotBounds)
    throw new Error("Chart and attribution must be visible");
  expect(attributionBounds.y).toBeGreaterThanOrEqual(
    plotBounds.y + plotBounds.height,
  );
  await attribution.press("Home");
  expect(await reading.locator("time").getAttribute("datetime")).toBe(latest);
  await chart.press("Home");
  await expect(reading.locator("time")).not.toHaveAttribute(
    "datetime",
    latest ?? "",
  );
});

test("holds live sort while focused and pauses streaming on demand", async ({
  page,
}) => {
  const streamId = "94040cef-e9d1-4ff8-b6e6-ec7431045cf8";
  const quote = (symbol: string, priceCents: number, sequence: number) => ({
    symbol,
    priceCents,
    previousCloseCents: 10000,
    sequence,
    asOfMs: 1770000000000 + sequence,
  });
  const first = [quote("AAPL", 12000, 1), quote("AMZN", 11000, 1)];
  const latest = [first[0]!, quote("AMZN", 13000, 2)];
  await page.route("**/api/stocks", (route) =>
    route.fulfill({
      json: {
        streamId,
        simulated: true,
        stocks: first.map((entry) => ({
          stock: {
            symbol: entry.symbol,
            name: entry.symbol,
            exchange: "NYSE",
            sector: "Technology",
            currency: "USD",
          },
          quote: entry,
        })),
      },
    }),
  );
  let socket: WebSocketRoute | undefined;
  let snapshots = first;
  let closes = 0;
  await page.routeWebSocket("**/ws", (connection) => {
    socket = connection;
    connection.onClose(() => {
      closes++;
    });
    connection.onMessage((message) => {
      const command = JSON.parse(String(message));
      if (command.type === "ping")
        connection.send(
          JSON.stringify({ v: 1, type: "pong", nonce: command.nonce }),
        );
      if (command.type === "subscribe")
        connection.send(
          JSON.stringify({
            v: 1,
            type: "snapshot",
            streamId,
            simulated: true,
            quotes: snapshots,
          }),
        );
    });
  });

  await page.goto("/");
  const feed = page.getByRole("banner").getByRole("status");
  await expect(feed).toHaveText("Live");
  await page.getByLabel("Sort by").selectOption("priceHigh");
  const focusedStar = page.getByRole("button", { name: "Watch AMZN" });
  await focusedStar.focus();
  expect(socket).toBeDefined();
  socket?.send(
    JSON.stringify({
      v: 1,
      type: "price_update",
      streamId,
      simulated: true,
      quotes: [latest[1]],
    }),
  );
  await expect(
    page.locator("tbody tr").filter({ hasText: "AMZN" }),
  ).toContainText("$130.00");
  await expect(page.locator("tbody tr").first()).toContainText("AAPL");
  await expect(focusedStar).toBeFocused();
  await expect(
    page.getByRole("columnheader", { name: "Price", exact: true }),
  ).toHaveAttribute("aria-sort", "other");

  await page.getByLabel("Sort by").focus();
  await expect(page.locator("tbody tr").first()).toContainText("AMZN");
  await page.getByRole("button", { name: "Pause live updates" }).click();
  await expect(feed).toHaveText(/^Paused\b/);
  await expect.poll(() => closes).toBe(1);
  await expect(page.locator("tbody tr").first()).toContainText("$130.00");
  snapshots = [first[0]!, quote("AMZN", 13500, 3)];
  await page.getByRole("button", { name: "Resume live updates" }).click();
  await expect(feed).toHaveText("Live");
  await expect(page.locator("tbody tr").first()).toContainText("$135.00");
});
