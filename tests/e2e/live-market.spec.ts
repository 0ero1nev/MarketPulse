import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    marketTestSockets: WebSocket[];
  }
}

test("streams prices through one real socket and recovers from a disconnect", async ({
  page,
  context,
}) => {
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
  const feed = page
    .getByRole("status")
    .filter({ hasText: /Live connection|Reconnecting/ });
  await expect(feed).toHaveText("Live connection");
  const row = page.getByRole("row", { name: /AAPL Apple/ });
  const rowPrice = row.locator(".tick-price");
  const firstPrice = await rowPrice.innerText();
  await expect(rowPrice).not.toHaveText(firstPrice);
  expect(await page.evaluate(() => window.marketTestSockets.length)).toBe(1);

  await context.setOffline(true);
  await page.evaluate(() => window.marketTestSockets[0]?.close());
  await expect(feed).toContainText("Reconnecting");
  await expect(rowPrice).toContainText("$");
  await context.setOffline(false);
  await expect(feed).toHaveText("Live connection");
  const reconnectedPrice = await rowPrice.innerText();
  await expect(rowPrice).not.toHaveText(reconnectedPrice);

  await row.getByRole("link", { name: "AAPL Apple" }).click();
  const count = await page.evaluate(() => window.marketTestSockets.length);
  await page.getByRole("button", { name: "ALL", exact: true }).click();
  const chartPrice = page.locator("#chart-reading strong");
  await expect(chartPrice).toContainText("$");
  const initialClose = await chartPrice.innerText();
  await expect(chartPrice).not.toHaveText(initialClose);
  expect(await page.evaluate(() => window.marketTestSockets.length)).toBe(
    count,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
