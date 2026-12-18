import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./app/app";
import { MarketConnection } from "./app/market-connection";
import { createQueryClient } from "./app/query-client";
import {
  minimumSplashDuration,
  waitForDelay,
} from "./services/loading-simulation";

function Application() {
  useLayoutEffect(() => {
    window.dispatchEvent(new Event("marketpulse:shell-ready"));
  }, []);

  return (
    <>
      <MarketConnection />
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </>
  );
}

function reportStartupError(error: unknown) {
  console.error(error);
  window.dispatchEvent(new Event("marketpulse:startup-error"));
}

async function start() {
  // Load styles without blocking the initial HTML splash paint.
  await import("./styles.css");
  const minimum = minimumSplashDuration();
  const shownAt =
    performance.getEntriesByName("marketpulse:splash-start")[0]?.startTime ?? 0;
  const remaining = minimum - (performance.now() - shownAt);
  if (remaining > 0) {
    const controller = new AbortController();
    const cancel = (event: PageTransitionEvent) => {
      if (!event.persisted) controller.abort();
    };
    window.addEventListener("pagehide", cancel);
    try {
      await waitForDelay(remaining, controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      throw error;
    } finally {
      window.removeEventListener("pagehide", cancel);
    }
  }
  if (document.getElementById("startup-splash")?.dataset.state === "failed")
    return;

  const root = document.getElementById("root");
  if (!root) throw new Error("Missing application root");

  createRoot(root, { onUncaughtError: reportStartupError }).render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <Application />
      </QueryClientProvider>
    </StrictMode>,
  );
}

void start().catch(reportStartupError);
