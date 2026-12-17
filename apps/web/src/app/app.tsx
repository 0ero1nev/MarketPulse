import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router";
import { EmptyState, PageLoader } from "../components/feedback";
import { PortfolioPageSkeleton } from "../features/portfolio/components/portfolio-skeleton";
import { StockDetailSkeleton } from "../features/stock-detail/stock-detail-skeleton";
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
            <Suspense fallback={<PortfolioPageSkeleton />}>
              <PortfolioPage />
            </Suspense>
          }
        />
        <Route
          path="stocks/:symbol"
          element={
            <Suspense
              fallback={
                <>
                  <span className="back-link" aria-hidden="true">
                    ← Market
                  </span>
                  <PageLoader label="Opening stock details…">
                    <StockDetailSkeleton />
                  </PageLoader>
                </>
              }
            >
              <StockDetailPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <EmptyState title="Page not found">
              <Link className="button" to="/">
                Go to market
              </Link>
            </EmptyState>
          }
        />
      </Route>
    </Routes>
  );
}
