import { useQuery } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { Link } from "react-router";
import {
  EmptyState,
  ErrorState,
  PageLoader,
  RefreshingIndicator,
} from "../components/feedback";
import { QueryFeedback } from "../components/query-feedback";
import { WatchlistSkeleton } from "../features/market/directory-skeleton";
import { StockDirectory } from "../features/market/stock-directory";
import { useWatchlist } from "../features/watchlist/watchlist-store";
import { stocksQuery } from "../services/api/market";
import { useMarketInterest } from "../services/websocket/use-market-interest";

function WatchlistEmpty() {
  return (
    <div className="panel">
      <EmptyState title="Your watchlist is empty">
        <p>Use the star beside a stock to save it here.</p>
        <Link className="button button-primary" to="/">
          Browse market
        </Link>
      </EmptyState>
    </div>
  );
}

export function WatchlistPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useCallback(() => heading.current?.focus(), []);
  const symbols = useWatchlist((state) => state.symbols);
  const query = useQuery({ ...stocksQuery(), enabled: symbols.length > 0 });
  const stocks = query.data?.stocks.filter(({ stock }) =>
    symbols.includes(stock.symbol),
  );

  useMarketInterest(stocks?.map(({ stock }) => stock.symbol) ?? []);

  return (
    <>
      <div className="page-heading">
        <h1 ref={heading} tabIndex={-1}>
          Watchlist
        </h1>
        {symbols.length ? (
          <p>
            {symbols.length}{" "}
            {symbols.length === 1 ? "saved stock" : "saved stocks"}
          </p>
        ) : null}
      </div>
      {!symbols.length ? (
        <WatchlistEmpty />
      ) : query.data && stocks ? (
        <>
          <QueryFeedback
            query={query}
            failure="Watchlist refresh failed. Showing the last available snapshot."
          />
          {stocks.length ? (
            <StockDirectory
              stocks={stocks}
              streamId={query.data.streamId}
              title="Saved stocks"
              onRemove={focusHeading}
            >
              {query.isRefetching && (
                <RefreshingIndicator>Refreshing…</RefreshingIndicator>
              )}
            </StockDirectory>
          ) : (
            <div className="panel">
              <EmptyState title="Saved stocks are unavailable">
                <Link className="button" to="/">
                  Browse market
                </Link>
                {query.isRefetching && (
                  <RefreshingIndicator>Refreshing…</RefreshingIndicator>
                )}
              </EmptyState>
            </div>
          )}
        </>
      ) : query.isError ? (
        <div className="panel">
          <ErrorState
            title="Watchlist quotes couldn't load"
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : (
        <PageLoader
          label={
            query.isPaused
              ? "Waiting for a network connection…"
              : "Loading watchlist quotes…"
          }
        >
          <WatchlistSkeleton rows={symbols.length} />
        </PageLoader>
      )}
    </>
  );
}
