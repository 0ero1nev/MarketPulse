import { expect, test } from "@playwright/test";

const entryPath = /\/assets\/index-[^/]+\.js$/;
const stylesPath = /\/assets\/styles-[^/]+\.css$/;
const cream = "rgb(255, 249, 233)";

function gate() {
  let release = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { release, wait };
}

test("paints before the entry and stylesheet, then hands off to the shell on load and refresh", async ({
  page,
}, info) => {
  await page.setViewportSize(
    info.project.name.startsWith("desktop")
      ? { width: 1440, height: 900 }
      : { width: 390, height: 844 },
  );
  let entry = gate();
  const styles = gate();
  const market = gate();
  await page.route(entryPath, async (route) => {
    await entry.wait;
    await route.continue();
  });
  await page.route(stylesPath, async (route) => {
    await styles.wait;
    await route.continue();
  });
  await page.route("**/api/stocks", async (route) => {
    await market.wait;
    await route.continue();
  });
  // The socket opens but the application never receives its handshake reply.
  await page.routeWebSocket("**/ws", () => {});
  await page.addInitScript(() => {
    window.addEventListener("marketpulse:shell-ready", () => {
      queueMicrotask(() => {
        const splash = document.getElementById("startup-splash");
        const root = document.getElementById("root");
        if (
          splash?.dataset.state === "ready" &&
          root?.querySelector("nav") &&
          !root.inert
        ) {
          document.documentElement.dataset.handoff = "shell-ready";
        }
      });
    });
  });

  await page.goto("/", { waitUntil: "commit" });
  const splash = page.locator("#startup-splash");
  const shell = page.getByRole("navigation", { name: "Primary" });
  const root = page.locator("#root");

  await expect(
    splash.getByRole("heading", { name: "MarketPulse" }),
  ).toBeVisible();
  await expect(splash.getByRole("status")).toHaveText("Starting MarketPulse…");
  await expect(splash).toHaveCSS("background-color", cream);
  await expect(splash).toHaveCSS("transition-duration", "0.18s");
  await expect(splash.locator(".startup-chart-line")).toHaveCSS(
    "animation-name",
    "startup-draw",
  );
  await expect(root).toBeEmpty();
  await expect(splash).toHaveCount(1);
  await page.screenshot({
    path: info.outputPath("startup-splash.png"),
    animations: "disabled",
    scale: "css",
  });

  const stylesheetRequest = page.waitForRequest(stylesPath);
  entry.release();
  await stylesheetRequest;
  await expect(splash).toBeVisible();
  await expect(root).toBeEmpty();
  styles.release();

  await expect(splash).toHaveCount(0);
  await expect(shell).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute(
    "data-handoff",
    "shell-ready",
  );
  await expect(page.locator("html")).toHaveCSS("background-color", cream);
  await expect(page.getByText("Loading market data…")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("status")).toHaveText(
    "Connecting",
  );
  expect(
    await page.evaluate(() => document.activeElement === document.body),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("startup-shell.png"),
    scale: "css",
  });
  market.release();
  await expect(page.getByRole("link", { name: "AAPL Apple" })).toBeVisible();

  entry = gate();
  await page.reload({ waitUntil: "commit" });
  await expect(splash.getByRole("status")).toHaveText("Starting MarketPulse…");
  await expect(splash).toHaveCount(1);
  await expect(root).toBeEmpty();
  entry.release();
  await expect(splash).toHaveCount(0);
  await expect(shell).toBeVisible();
  await shell.getByRole("link", { name: "Watchlist" }).click();
  await expect(page.getByRole("heading", { name: "Watchlist" })).toBeVisible();
  await expect(splash).toHaveCount(0);
});

test("centers the splash across viewport sizes and respects reduced motion", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const entry = gate();
  await page.route(entryPath, async (route) => {
    await entry.wait;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const content = page.locator(".startup-content");
  await expect(content).toBeVisible();
  const sizes: [number, number][] = info.project.name.startsWith("desktop")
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
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const bounds = await content.boundingBox();
    if (!bounds) throw new Error("Expected splash content to be visible");
    expect(Math.abs(bounds.x + bounds.width / 2 - width / 2)).toBeLessThan(1);
    expect(Math.abs(bounds.y + bounds.height / 2 - height / 2)).toBeLessThan(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  const splash = page.locator("#startup-splash");
  await expect(splash.locator(".startup-chart-line")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(splash).toHaveCSS("transition-duration", "0s");
  entry.release();
  await expect(splash).toHaveCount(0);
});

test("offers keyboard recovery when the entry script fails", async ({
  page,
}, info) => {
  await page.route(entryPath, (route) => route.abort(), { times: 1 });
  await page.goto("/watchlist");
  const splash = page.locator("#startup-splash");
  await expect(splash.getByRole("alert")).toHaveText(
    "MarketPulse couldn’t start",
  );
  await expect(
    splash.getByText(/application files couldn’t load/),
  ).toBeVisible();
  await expect(splash.getByRole("status")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.activeElement === document.body),
  ).toBe(true);
  const reload = splash.getByRole("button", { name: "Reload page" });
  await page.keyboard.press("Tab");
  await expect(reload).toBeFocused();
  await page.screenshot({
    path: info.outputPath("startup-failure.png"),
    scale: "css",
  });
  await page.keyboard.press("Enter");
  await expect(splash).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Watchlist" })).toBeVisible();
});

test("reports an initialization error after the bundle loads", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("tested-startup-render-failure")) return;
    sessionStorage.setItem("tested-startup-render-failure", "true");
    document.createElement = new Proxy(document.createElement, {
      apply(target, receiver, args) {
        if (args[0] === "main")
          throw new Error("Simulated shell render failure");
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  await page.goto("/");
  const splash = page.locator("#startup-splash");
  await expect(splash.getByRole("alert")).toHaveText(
    "MarketPulse couldn’t start",
  );
  await expect(splash.getByText("Reload the page to try again.")).toBeVisible();
  await splash.getByRole("button", { name: "Reload page" }).click();
  await expect(splash).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});

test("announces slow startup and offers reload after a stalled request times out", async ({
  page,
}) => {
  await page.clock.install();
  const entry = gate();
  await page.route(
    entryPath,
    async (route) => {
      await entry.wait;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto("/", { waitUntil: "commit" });
  const splash = page.locator("#startup-splash");
  await expect(splash.getByRole("status")).toHaveText("Starting MarketPulse…");
  await page.clock.fastForward(4_000);
  await expect(splash.getByRole("status")).toHaveText(
    "Still starting MarketPulse…",
  );
  await page.clock.fastForward(16_000);
  await expect(splash.getByRole("alert")).toHaveText(
    "MarketPulse couldn’t start",
  );
  await expect(splash.getByText(/Startup took too long/)).toBeVisible();

  const stylesheetRequest = page.waitForResponse(stylesPath);
  entry.release();
  await stylesheetRequest;
  await expect(splash.getByRole("alert")).toBeVisible();
  await expect(page.locator("#root")).toBeEmpty();
  await splash.getByRole("button", { name: "Reload page" }).click();
  await expect(splash).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});
