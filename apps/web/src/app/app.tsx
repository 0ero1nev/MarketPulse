import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router";
import { StatusPanel } from "../components/status-panel";
import { MarketPage } from "../pages/market-page";
import { WatchlistPage } from "../pages/watchlist-page";
import { Layout } from "./layout";

const PortfolioPage = lazy(() => import("../pages/portfolio-page"));
const StockDetailPage = lazy(() => import("../pages/stock-detail-page"));

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MarketPage />} />
        <Route path="watchlist" element={<WatchlistPage />} />
        <Route
          path="portfolio"
          element={
            <Suspense
              fallback={
                <StatusPanel title="Opening portfolio…" kind="loading" />
              }
            >
              <PortfolioPage />
            </Suspense>
          }
        />
        <Route
          path="stocks/:symbol"
          element={
            <Suspense
              fallback={
                <StatusPanel title="Opening stock details…" kind="loading" />
              }
            >
              <StockDetailPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <StatusPanel title="Page not found">
              <Link className="button" to="/">
                Go to market
              </Link>
            </StatusPanel>
          }
        />
      </Route>
    </Routes>
  );
}
