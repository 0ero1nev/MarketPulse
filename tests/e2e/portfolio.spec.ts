import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";

async function addBuy(page: Page, quantity: string, price: string) {
  await page.getByRole("button", { name: "Add transaction" }).click();
  const form = page.getByRole("form", { name: "Add transaction" });
  await form
    .getByRole("combobox", { name: "Stock", exact: true })
    .selectOption("AAPL");
  await form.getByLabel("Quantity").fill(quantity);
  await form.getByLabel("Execution price (USD)").fill(price);
  const earlier = await page.evaluate(() => {
    const date = new Date(Date.now() - 48 * 60 * 60 * 1000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  });
  await form.getByLabel("Execution time (local)").fill(earlier);
  await form.getByRole("button", { name: "Save transaction" }).click();
}

test("records, edits, persists, and deletes a position and opens the stock detail", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const key = "marketpulse.portfolio.v1";
    if (localStorage.getItem(key) === null) localStorage.setItem(key, "[]");
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Portfolio", exact: true }).click();
  await expect(page.getByText("No transactions yet")).toBeVisible();
  await addBuy(page, "2.5", "100");

  const holdings = page.getByRole("table", {
    name: "Current stock holdings in US dollars",
  });
  const summary = page.getByRole("region", { name: "Portfolio summary" });
  await expect(
    holdings.getByRole("cell", { name: "2.5", exact: true }),
  ).toBeVisible();
  await expect(summary.getByText("$250.00", { exact: true })).toBeVisible();
  const chart = page.getByRole("figure", {
    name: "Historical portfolio market value chart",
  });
  await expect(chart.locator("#chart-reading")).toContainText("Net trades");
  const history = page.waitForResponse(
    (response) => response.ok() && response.url().endsWith("history?range=1W"),
  );
  await page
    .getByRole("group", { name: "Portfolio history range" })
    .getByRole("button", { name: "1W" })
    .click();
  await history;
  await expect(chart.locator("#chart-reading")).toContainText("Net trades");

  await page.setViewportSize({ width: 320, height: 760 });
  const sort = page.getByRole("combobox", { name: "Sort holdings" });
  await sort.selectOption("return");
  await expect(
    holdings.getByRole("columnheader", { name: "Return" }),
  ).toHaveAttribute("aria-sort", "descending");
  const fields = await sort.evaluate((control) => {
    const select = control.getBoundingClientRect();
    const chevron = control.nextElementSibling!.getBoundingClientRect();
    return {
      width: select.width,
      height: select.height,
      fontSize: parseFloat(getComputedStyle(control).fontSize),
      inset: select.right - chevron.right,
      centerOffset: Math.abs(
        select.top + select.height / 2 - chevron.top - chevron.height / 2,
      ),
    };
  });
  expect(fields.width).toBeGreaterThan(240);
  expect(fields.height).toBeGreaterThanOrEqual(48);
  expect(fields.fontSize).toBeGreaterThanOrEqual(16);
  expect(fields.inset).toBeGreaterThan(12);
  expect(fields.centerOffset).toBeLessThan(1);

  await page.getByRole("button", { name: "Edit AAPL buy" }).click();
  const edit = page.getByRole("form", { name: "Edit transaction" });
  await expect(
    edit.getByRole("combobox", { name: "Stock", exact: true }),
  ).toHaveCSS("font-size", "16px");
  await expect(
    edit.getByRole("combobox", { name: "Side", exact: true }),
  ).toHaveCSS("appearance", "base-select");
  await expect(edit.getByLabel("Quantity")).toHaveCSS("min-height", "48px");
  await expect(edit.getByLabel("Execution price (USD)")).toHaveCSS(
    "font-size",
    "16px",
  );
  await edit.getByLabel("Quantity").fill("3");
  await edit.getByRole("button", { name: "Save transaction" }).click();
  await expect(summary.getByText("$300.00", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    holdings.getByRole("cell", { name: "3", exact: true }),
  ).toBeVisible();
  await holdings.getByRole("link", { name: /^AAPL\b/ }).click();
  await expect(page).toHaveURL(/\/stocks\/AAPL$/);
  await page.getByRole("link", { name: "Portfolio", exact: true }).click();
  await page.getByRole("button", { name: "Delete AAPL buy" }).click();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(page.getByText("No open positions")).toBeVisible();
  await expect(page.getByText("No transactions yet")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 760 });
  const pause = page.getByRole("button", { name: "Pause live updates" });
  await pause.click();
  const nav = await page
    .getByRole("navigation", { name: "Primary" })
    .boundingBox();
  const resume = await page
    .getByRole("button", { name: "Resume live updates" })
    .boundingBox();
  if (!nav || !resume)
    throw new Error("Expected the mobile header controls to be visible");
  expect(resume.y + resume.height).toBeLessThanOrEqual(nav.y);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("updates holdings and overview on an existing socket price batch", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("marketpulse.portfolio.v1", "[]"),
  );
  const streamId = "94040cef-e9d1-4ff8-b6e6-ec7431045cf8";
  const asOfMs = Date.now();
  const initial = {
    symbol: "AAPL",
    priceCents: 12000,
    previousCloseCents: 11000,
    sequence: 1,
    asOfMs,
  };
  const simulated = true;
  await page.route("**/api/stocks", (route) =>
    route.fulfill({
      json: {
        streamId,
        simulated,
        stocks: [
          {
            stock: {
              symbol: "AAPL",
              name: "Apple",
              currency: "USD",
              exchange: "NASDAQ",
              sector: "Technology",
            },
            quote: initial,
          },
        ],
      },
    }),
  );
  await page.route("**/api/stocks/AAPL/history?range=*", (route) =>
    route.fulfill({
      json: {
        streamId,
        simulated,
        symbol: "AAPL",
        range: "1D",
        throughSequence: 1,
        candles: [
          {
            time: Math.floor(asOfMs / 60_000) * 60,
            openCents: 12000,
            highCents: 12000,
            lowCents: 12000,
            closeCents: 12000,
            volume: 1,
          },
        ],
      },
    }),
  );
  let socket: WebSocketRoute | undefined;
  let connections = 0;
  let subscribes = 0;
  await page.routeWebSocket("**/ws", (connection) => {
    socket = connection;
    connections++;
    connection.onMessage((data) => {
      const message = JSON.parse(String(data));
      if (message.type === "ping")
        connection.send(
          JSON.stringify({ v: 1, type: "pong", nonce: message.nonce }),
        );
      if (message.type === "subscribe") {
        subscribes++;
        connection.send(
          JSON.stringify({
            v: 1,
            type: "snapshot",
            streamId,
            simulated,
            quotes: [initial],
          }),
        );
      }
    });
  });

  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("status")).toHaveText("Live");
  await page.getByRole("link", { name: "Portfolio", exact: true }).click();
  const trade = page.getByRole("form", { name: "Simulated trade" });
  await trade.getByRole("combobox", { name: "Stock" }).selectOption("AAPL");
  const place = trade.getByRole("button", { name: "Place simulated trade" });
  await trade.getByLabel("Quantity").fill("100");
  await place.click();
  await expect(trade.getByRole("alert")).toContainText("Insufficient cash");
  await trade.getByLabel("Quantity").fill("2");
  await place.click();
  await expect(trade.getByRole("status")).toHaveText(
    "Bought 2 AAPL at $120.00 per share.",
  );
  const summary = page.getByRole("region", { name: "Portfolio summary" });
  const holdings = page.getByRole("table", {
    name: "Current stock holdings in US dollars",
  });
  const metric = (label: string) =>
    summary.getByText(label, { exact: true }).locator("..").locator("dd");
  await expect(metric("Market value")).toHaveText("$240.00");
  await expect(summary.getByText("$9,760.00", { exact: true })).toBeVisible();
  await expect.poll(() => subscribes).toBeGreaterThanOrEqual(2);
  expect(connections).toBe(1);
  if (!socket) throw new Error("Expected the centralized market socket");
  socket.send(
    JSON.stringify({
      v: 1,
      type: "price_update",
      streamId,
      simulated,
      quotes: [
        { ...initial, sequence: 2, priceCents: 12500, asOfMs: asOfMs + 2000 },
      ],
    }),
  );
  await expect(summary.getByText("$250.00", { exact: true })).toBeVisible();
  await expect(metric("Unrealized P&L")).toHaveText("+$10.00");
  await expect(
    holdings.getByRole("cell", { name: "$125.00", exact: true }),
  ).toBeVisible();
  await trade.getByRole("combobox", { name: "Side" }).selectOption("SELL");
  await trade.getByLabel("Quantity").fill("3");
  await place.click();
  await expect(trade.getByRole("alert")).toContainText(
    "sells more AAPL shares",
  );
  await trade.getByLabel("Quantity").fill("0.5");
  await place.click();
  await expect(trade.getByRole("status")).toHaveText(
    "Sold 0.5 AAPL at $125.00 per share.",
  );
  await expect(summary.getByText("$9,822.50", { exact: true })).toBeVisible();
  await expect(
    holdings.getByRole("cell", { name: "1.5", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause live updates" }).click();
  await expect(place).toBeDisabled();
  await expect(
    trade.getByText("Trading resumes when live quotes return."),
  ).toBeVisible();
});

test("opens a funded account and fits the trade ticket across viewport sizes", async ({
  page,
}, info) => {
  await page.goto("/portfolio");
  const summary = page.getByRole("region", { name: "Portfolio summary" });
  await expect(summary.getByText("$10,000.00", { exact: true })).toBeVisible();
  const holdings = page.getByRole("table", {
    name: "Current stock holdings in US dollars",
  });
  for (const symbol of ["AAPL", "MSFT", "NVDA"]) {
    await expect(
      holdings.getByRole("link", { name: new RegExp(`^${symbol}\\b`) }),
    ).toBeVisible();
  }

  const form = page.getByRole("form", { name: "Simulated trade" });
  const stock = form.getByRole("combobox", { name: "Stock" });
  const viewportSizes =
    info.project.name === "desktop-chromium"
      ? [
          [768, 1024],
          [1024, 768],
          [1440, 900],
          [1920, 1080],
        ]
      : [
          [320, 568],
          [375, 812],
          [390, 844],
          [430, 932],
        ];
  for (const [width = 320, height = 568] of viewportSizes) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  if (info.project.name === "mobile-chromium") {
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(stock).toHaveCSS("min-height", "48px");
    await expect(stock).toHaveCSS("font-size", "16px");
    await stock.scrollIntoViewIfNeeded();
    await stock.focus();
    await page.keyboard.press("Space");
    const pickerIsOpen = () =>
      stock.evaluate((select) => select.matches(":open"));
    await expect.poll(pickerIsOpen).toBe(true);
    const option = stock.locator("option[value='AAPL']");
    const optionHeight = await option.evaluate(
      (item) => item.getBoundingClientRect().height,
    );
    expect(optionHeight).toBeGreaterThanOrEqual(44);
    await page.screenshot({
      path: info.outputPath("trade-stock-picker.png"),
      scale: "css",
    });
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(stock).not.toHaveValue("");
    await stock.tap();
    await expect.poll(pickerIsOpen).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(pickerIsOpen).toBe(false);
    await expect(stock).toBeFocused();
  } else {
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await stock.selectOption("MSFT");
  await form.getByLabel("Quantity").fill("1");
  await expect(
    form.getByRole("button", { name: "Place simulated trade" }),
  ).toBeEnabled();
  await form.screenshot({ path: info.outputPath("simulated-trade.png") });
  await page.screenshot({
    path: info.outputPath("funded-account.png"),
    fullPage: true,
  });
  await page.reload();
  await expect(summary.getByText("$10,000.00", { exact: true })).toBeVisible();
  await expect(holdings.getByRole("row")).toHaveCount(4);
});

test("opens a prefilled order from market, holdings, watchlist, and stock details", async ({
  page,
}, info) => {
  const mobile = info.project.name === "mobile-chromium";
  if (mobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search" }).fill("MSFT");
  await expect(page.locator("#startup-splash")).toHaveCount(0);
  const marketRow = page.getByRole("row", { name: /MSFT Microsoft/ });
  const buy = marketRow.getByRole("link", { name: "Buy MSFT", exact: true });
  const sell = marketRow.getByRole("link", { name: "Sell MSFT", exact: true });
  for (const action of [buy, sell]) {
    await expect(action).toBeVisible();
    const bounds = await action.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await buy.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath("market-trade-links.png"),
    scale: "css",
  });

  if (mobile) await buy.tap();
  else await buy.press("Enter");
  const form = page.getByRole("form", { name: "Simulated trade" });
  const stock = form.getByRole("combobox", { name: "Stock" });
  const side = form.getByRole("combobox", { name: "Side" });
  const quantity = form.getByLabel("Quantity");
  const place = form.getByRole("button", { name: "Place simulated trade" });
  await expect(page).toHaveURL(/\/portfolio\?symbol=MSFT&side=buy$/);
  await expect(
    page.getByRole("heading", { name: "Simulated trade" }),
  ).toBeFocused();
  await expect(stock).toHaveValue("MSFT");
  await expect(side).toHaveValue("BUY");
  await expect(quantity).toHaveValue("");
  await quantity.fill("1");
  await place.click();
  await expect(form.getByRole("status")).toContainText("Bought 1 MSFT");

  const holdings = page.getByRole("table", {
    name: "Current stock holdings in US dollars",
  });
  const holding = holdings.getByRole("row", { name: /MSFT Microsoft/ });
  await expect(
    holding.getByRole("cell", { name: "6", exact: true }),
  ).toBeVisible();
  await holding.getByRole("link", { name: "Sell MSFT", exact: true }).click();
  await expect(page).toHaveURL(/\/portfolio\?symbol=MSFT&side=sell$/);
  await expect(
    page.getByRole("heading", { name: "Simulated trade" }),
  ).toBeFocused();
  await expect(stock).toHaveValue("MSFT");
  await expect(side).toHaveValue("SELL");
  await quantity.fill("1");
  await place.click();
  await expect(form.getByRole("status")).toContainText("Sold 1 MSFT");
  await expect(
    holding.getByRole("cell", { name: "5", exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Market", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill("MSFT");
  await marketRow.getByRole("button", { name: "Watch MSFT" }).click();
  await page.getByRole("link", { name: "Watchlist", exact: true }).click();
  await page.getByRole("link", { name: "Buy MSFT", exact: true }).click();
  await expect(stock).toHaveValue("MSFT");
  await expect(side).toHaveValue("BUY");

  await page.goBack();
  await page.getByRole("link", { name: "MSFT Microsoft" }).click();
  await expect(
    page.getByRole("heading", { name: "Microsoft", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("detail-trade-links.png"),
    scale: "css",
  });
  await page.getByRole("link", { name: "Sell MSFT", exact: true }).click();
  await expect(stock).toHaveValue("MSFT");
  await expect(side).toHaveValue("SELL");
  await page.reload();
  await expect(stock).toHaveValue("MSFT");
  await expect(side).toHaveValue("SELL");
  await expect(quantity).toHaveValue("");
});
