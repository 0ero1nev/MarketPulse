import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    marketTestSockets: WebSocket[];
  }
}

test("streams prices through one real socket and recovers from a disconnect", async ({
  page,
  context,
}, info) => {
  await page.addInitScript(() => {
    const Native = window.WebSocket;
    window.marketTestSockets = [];
    window.WebSocket = class extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        if (new URL(url).pathname === "/ws")
          window.marketTestSockets.push(this);
      }
    };
  });
  await page.goto("/");
  const feed = page.getByRole("banner").getByRole("status");
  await expect(feed).toHaveText("Live");
  const row = page.getByRole("row", { name: /AAPL Apple/ });
  const rowPrice = row.locator(".tick-price");
  async function displayedPrice() {
    const text = await rowPrice.innerText();
    const amount = text.match(/\$[\d,.]+/)?.[0];
    if (!amount) throw new Error("Expected a displayed dollar price");
    return amount;
  }

  const firstPrice = await displayedPrice();
  await expect.poll(displayedPrice, { timeout: 10_000 }).not.toBe(firstPrice);
  expect(await page.evaluate(() => window.marketTestSockets.length)).toBe(1);

  await context.setOffline(true);
  await page.evaluate(() => window.marketTestSockets[0]?.close());
  await expect(feed).toContainText("Reconnecting");
  await expect(feed.getByText("Prices may be stale")).toBeVisible();
  const stalePrice = await displayedPrice();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("market-reconnecting.png") });
  expect(await displayedPrice()).toBe(stalePrice);
  await context.setOffline(false);
  await expect(feed).toHaveText("Live");
  const reconnectedPrice = await displayedPrice();
  await expect
    .poll(displayedPrice, { timeout: 10_000 })
    .not.toBe(reconnectedPrice);

  await row.getByRole("link", { name: "AAPL Apple" }).click();
  const count = await page.evaluate(() => window.marketTestSockets.length);
  await page.getByRole("button", { name: "ALL", exact: true }).click();
  const chartPrice = page.locator("#chart-reading strong");
  await expect(chartPrice).toContainText("$");
  const initialClose = await chartPrice.innerText();
  await expect(chartPrice).not.toHaveText(initialClose, { timeout: 10_000 });
  expect(await page.evaluate(() => window.marketTestSockets.length)).toBe(
    count,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
