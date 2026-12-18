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

test("chooses share quantities and trades from stock-level buttons", async ({
  page,
}, info) => {
  const mobile = info.project.name === "mobile-chromium";
  if (mobile) await page.setViewportSize({ width: 320, height: 568 });
  let releaseQuote = () => {};
  const quoteGate = new Promise<void>((resolve) => {
    releaseQuote = resolve;
  });
  await page.route(
    "**/api/stocks/MSFT",
    async (route) => {
      await quoteGate;
      await route.fulfill({ status: 403, body: "Quote unavailable" });
    },
    { times: 1 },
  );
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search" }).fill("MSFT");
  await expect(page.locator("#startup-splash")).toHaveCount(0);

  const buy = page.getByRole("button", { name: "Buy MSFT", exact: true });
  const sell = page.getByRole("button", { name: "Sell MSFT", exact: true });
  for (const action of [buy, sell]) {
    const bounds = await action.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
  }
  if (mobile) await buy.tap();
  else await buy.press("Enter");

  const buyDialog = page.getByRole("dialog", { name: "Buy MSFT" });
  const buyQuantity = buyDialog.getByLabel("Quantity (shares)");
  await expect(page).toHaveURL(/\/$/);
  await expect(buyQuantity).toHaveValue("");
  await expect(buyDialog.getByRole("button", { name: "Close" })).toBeFocused();
  await buyDialog.getByRole("button", { name: "5 shares" }).click();
  await expect(buyQuantity).toHaveValue("5");
  await expect(
    buyDialog.getByRole("button", { name: "5 shares" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(buyDialog.getByText("Loading quote…")).toBeVisible();
  await expect(
    buyDialog.getByRole("button", { name: "Confirm buy" }),
  ).toBeDisabled();
  releaseQuote();
  await expect(buyDialog.getByRole("alert")).toHaveText(
    "The stock quote couldn't load",
  );
  await buyDialog.getByRole("button", { name: "Retry quote" }).click();
  await expect(buyQuantity).toHaveValue("5");
  const viewports = mobile
    ? [
        [320, 568],
        [375, 812],
        [390, 844],
        [430, 932],
      ]
    : [
        [768, 1024],
        [1024, 768],
        [1440, 900],
        [1920, 1080],
      ];
  for (const [width = 320, height = 568] of viewports) {
    await page.setViewportSize({ width, height });
    const bounds = await buyDialog.boundingBox();
    if (!bounds) throw new Error("Expected the order dialog to be visible");
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
  }
  if (mobile) await page.setViewportSize({ width: 320, height: 568 });
  await expect(
    buyDialog.getByRole("button", { name: "Confirm buy" }),
  ).toBeEnabled();
  await page.screenshot({
    path: info.outputPath("buy-shares.png"),
    scale: "css",
  });
  await buyDialog.getByRole("button", { name: "Confirm buy" }).click();
  await expect(buyDialog.getByRole("status")).toContainText("Bought 5 MSFT");
  await buyDialog.getByRole("button", { name: "Close" }).click();
  await expect(buy).toBeFocused();
  await page.getByRole("link", { name: "Portfolio", exact: true }).click();

  const holdings = page.getByRole("table", {
    name: "Current stock holdings in US dollars",
  });
  const holding = holdings.getByRole("row", { name: /MSFT Microsoft/ });
  await expect(
    holding.getByRole("cell", { name: "10", exact: true }),
  ).toBeVisible();
  await holding.getByRole("button", { name: "Sell MSFT", exact: true }).click();
  const sellDialog = page.getByRole("dialog", { name: "Sell MSFT" });
  await sellDialog.getByLabel("Quantity (shares)").fill("2.5");
  await sellDialog.getByRole("button", { name: "Confirm sell" }).click();
  await expect(sellDialog.getByRole("status")).toContainText("Sold 2.5 MSFT");
  await sellDialog.getByRole("button", { name: "Close" }).click();
  await expect(
    holding.getByRole("cell", { name: "7.5", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    holding.getByRole("cell", { name: "7.5", exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Market", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill("MSFT");
  await page.getByRole("button", { name: "Watch MSFT" }).click();
  await page.getByRole("link", { name: "Watchlist", exact: true }).click();
  await buy.click();
  await buyDialog.getByRole("button", { name: "10 shares" }).click();
  await page.keyboard.press("Escape");
  await expect(buyDialog).toHaveCount(0);
  await expect(buy).toBeFocused();

  await page.getByRole("link", { name: "MSFT Microsoft" }).click();
  await sell.click();
  await expect(sellDialog.getByLabel("Quantity (shares)")).toHaveValue("");
  await expect(
    sellDialog.getByRole("button", { name: "Confirm sell" }),
  ).toBeEnabled();
});

test("windows transaction history and keeps older row actions reachable", async ({
  page,
}, info) => {
  const total = 100;
  await page.addInitScript((count) => {
    const trades = Array.from({ length: count }, (_, index) => ({
      id: `history-${index}`,
      symbol: index === 0 ? "MSFT" : "AAPL",
      side: "BUY",
      quantity: String(index + 1),
      price: "100",
      executedAt: Date.UTC(2025, 0, 1, 0, index),
      ...(index % 2 === 0 && index !== 0 ? { source: "opening" } : {}),
    }));
    localStorage.setItem("marketpulse.portfolio.v1", JSON.stringify(trades));
  }, total);
  await page.goto("/portfolio");

  const scroller = page.getByRole("region", {
    name: "Transactions table scroll area",
  });
  const table = scroller.getByRole("table");
  const newest = table.getByRole("row").nth(1);
  const oldest = table.getByRole("row").filter({ hasText: "MSFT" });
  await expect(table).toHaveAttribute("aria-rowcount", String(total + 1));
  await expect(newest).toHaveAttribute("aria-rowindex", "2");
  await expect(oldest).toHaveCount(0);
  expect(await table.getByRole("row").count()).toBeLessThan(20);

  const sizes =
    info.project.name === "mobile-chromium"
      ? [
          [320, 568],
          [375, 812],
          [390, 844],
          [430, 932],
        ]
      : [
          [768, 1024],
          [1024, 768],
          [1440, 900],
          [1920, 1080],
        ];
  for (const [width = 320, height = 568] of sizes) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await scroller.evaluate((el) => el.scrollHeight > el.clientHeight),
    ).toBe(true);
  }

  const mobile = info.project.name === "mobile-chromium";
  await page.setViewportSize(
    mobile ? { width: 320, height: 568 } : { width: 1440, height: 900 },
  );
  await scroller.screenshot({
    path: info.outputPath("transaction-history-top.png"),
  });

  const editNewest = newest.getByRole("button", { name: "Edit AAPL buy" });
  await editNewest.focus();
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    el.scrollLeft = el.scrollWidth;
  });
  await expect(oldest).toHaveAttribute("aria-rowindex", String(total + 1));
  await expect(editNewest).toBeFocused();
  expect(await table.getByRole("row").count()).toBeLessThan(20);
  const header = table.getByRole("columnheader", { name: "Actions" });
  await expect(header).toBeInViewport();
  expect((await header.boundingBox())?.y).toBeCloseTo(
    (await scroller.boundingBox())?.y ?? 0,
    0,
  );
  const deleteOldest = oldest.getByRole("button", { name: "Delete MSFT buy" });
  await expect(deleteOldest).toBeInViewport();
  await scroller.screenshot({
    path: info.outputPath("transaction-history-bottom.png"),
  });

  if (mobile) await deleteOldest.tap();
  else await deleteOldest.press("Enter");
  await expect(page.getByText("Delete the buy of 1 MSFT?")).toBeVisible();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(table).toHaveAttribute("aria-rowcount", String(total));
  await expect(oldest).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Transaction history" }),
  ).toBeFocused();
});
