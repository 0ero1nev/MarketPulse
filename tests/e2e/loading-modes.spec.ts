import { expect, test } from "@playwright/test";

const mode = process.env.VITE_LOADING_MODE ?? "normal";
const simulated = mode === "demo" || mode === "slow";

test("loads the normal dashboard without a simulated splash hold", async ({
  page,
}) => {
  test.skip(
    simulated || Boolean(process.env.VITE_MIN_SPLASH_MS),
    "Uses the default splash minimum",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "AAPL Apple" })).toBeVisible();
  await expect(page.locator("#startup-splash")).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("status")).toHaveText("Live");
});

test("shows simulated loading and cancels superseded work", async ({
  page,
}, info) => {
  test.skip(!simulated, "Build the app in demo or slow mode");
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests: string[] = [];
  await page.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        if (new URL(url).pathname === "/ws") {
          window.addEventListener(
            "marketpulse:test-disconnect",
            () => this.close(),
            { once: true },
          );
        }
      }
    };
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/stocks"))
      requests.push(url.pathname + url.search);
  });
  const screenshot = async (name: string) => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`${mode}-${name}.png`),
      scale: "css",
    });
  };

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#startup-splash")).toBeVisible();
  expect(requests).toEqual([]);
  await screenshot("splash");
  const feed = page.getByRole("banner").getByRole("status");
  await expect(page.getByText("Loading market data…")).toBeVisible();
  await expect(feed).toHaveText("Connecting");
  await expect(page.locator("#startup-splash")).toHaveCount(0);
  await screenshot("market-connecting");
  const apple = page.getByRole("link", { name: "AAPL Apple" });
  const microsoft = page.getByRole("link", { name: "MSFT Microsoft" });
  await expect(apple).toBeVisible();
  await expect(feed).toHaveText("Live");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("marketpulse:test-disconnect")),
  );
  await expect(feed).toContainText("Reconnecting");
  await screenshot("reconnecting");
  await expect(feed).toHaveText("Live", { timeout: 15_000 });

  const market = page
    .getByRole("navigation")
    .getByRole("link", { name: "Market", exact: true });
  const portfolio = page.getByRole("link", { name: "Portfolio", exact: true });
  await apple.click();
  await expect(page.getByText("Loading stock details…")).toBeVisible();
  await market.click();
  await microsoft.click();
  await expect(page.getByText("Loading stock details…")).toBeVisible();
  await screenshot("stock-detail");
  const chart = page.getByRole("figure", { name: "MSFT price chart" });
  await expect(chart.getByText("Loading price history…")).toBeVisible();
  await screenshot("chart-history");
  const ranges = page.getByRole("group", { name: "Chart range" });
  await ranges.getByRole("button", { name: "1W", exact: true }).click();
  await ranges.getByRole("button", { name: "1M", exact: true }).click();
  await ranges.getByRole("button", { name: "3M", exact: true }).click();
  await expect(chart.locator("#chart-reading")).toBeVisible();
  await expect(page).toHaveURL(/range=3M$/);
  expect(requests).not.toContain("/api/stocks/AAPL");
  expect(requests).not.toContain("/api/stocks/MSFT/history?range=1W");
  expect(requests).not.toContain("/api/stocks/MSFT/history?range=1M");

  await portfolio.click();
  await expect(page.getByText("Opening portfolio…")).toBeVisible();
  await screenshot("portfolio-route");
  await market.click();
  await portfolio.click();
  await expect(page.getByText("Opening portfolio…")).toBeVisible();
  const add = page.getByRole("button", { name: "Add transaction" });
  await expect(add).toBeEnabled();
  async function submitBuy() {
    await add.click();
    const form = page.getByRole("form", { name: "Add transaction" });
    await form
      .getByRole("combobox", { name: "Stock", exact: true })
      .selectOption("AAPL");
    await form.getByLabel("Quantity").fill("2");
    await form.getByLabel("Execution price (USD)").fill("100");
    await form.getByLabel("Execution time (local)").fill("2025-01-01T09:30");
    await form.getByRole("button", { name: "Save transaction" }).click();
    await expect(
      form.getByRole("button", { name: "Saving transaction…" }),
    ).toBeDisabled();
  }
  await submitBuy();
  await market.click();
  await portfolio.click();
  await submitBuy();
  await screenshot("saving-transaction");
  const trade = page.getByRole("row", { name: /AAPL BUY/ });
  await expect(trade).toHaveCount(1);
  await page.getByRole("button", { name: "Delete AAPL buy" }).click();
  await page.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(
    page.getByRole("button", { name: "Deleting transaction…" }),
  ).toBeDisabled();
  await expect(trade).toHaveCount(0);
});
