import { useQuery } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { Link } from "react-router";
import { StatusPanel } from "../components/status-panel";
import { StockDirectory } from "../features/market/stock-directory";
import { useWatchlist } from "../features/watchlist/watchlist-store";
import { stocksQuery } from "../services/api/market";

import { useMarketInterest } from "../services/websocket/use-market-interest";

function WatchlistEmpty() {
  return (
    <div className="panel">
      <StatusPanel title="Your watchlist is empty">
        <p>Use the star beside a stock to save it here.</p>
        <Link className="button button-primary" to="/">
          Browse market
        </Link>
      </StatusPanel>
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
      ) : stocks?.length && query.data ? (
        <>
          {query.isError && (
            <p className="inline-message" role="status">
              Showing saved stocks from the last available market snapshot.
            </p>
          )}
          <StockDirectory
            stocks={stocks}
            streamId={query.data.streamId}
            title="Saved stocks"
            onRemove={focusHeading}
          />
        </>
      ) : (
        <div className="panel">
          {query.isError ? (
            <StatusPanel title="Watchlist quotes couldn't load" kind="error">
              <button
                className="button"
                type="button"
                onClick={() => void query.refetch()}
              >
                Try again
              </button>
            </StatusPanel>
          ) : stocks ? (
            <StatusPanel title="Saved stocks are unavailable">
              <Link className="button" to="/">
                Browse market
              </Link>
            </StatusPanel>
          ) : (
            <StatusPanel
              title={
                query.isPaused
                  ? "Waiting for a network connection…"
                  : "Loading watchlist quotes…"
              }
              kind="loading"
            />
          )}
        </div>
      )}
    </>
  );
}
