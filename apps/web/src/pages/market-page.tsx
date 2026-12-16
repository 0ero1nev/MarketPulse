import { useQuery } from "@tanstack/react-query";
import { StatusPanel } from "../components/status-panel";
import { MarketBreadth } from "../features/market/market-breadth";
import { StockDirectory } from "../features/market/stock-directory";
import { stocksQuery } from "../services/api/market";
import { useMarketInterest } from "../services/websocket/use-market-interest";
import { useMarketStore } from "../stores/market-store";
import { timeLabel } from "../utils/market-format";

export function MarketPage() {
  const query = useQuery(stocksQuery());
  const stocks = query.data?.stocks;
  const restStream = query.data?.streamId;
  const showSnapshot = useMarketStore(
    (state) => !state.streamId || state.streamId === restStream,
  );
  useMarketInterest(stocks?.map(({ stock }) => stock.symbol) ?? []);
  const snapshotTime = stocks?.reduce(
    (latest, { quote }) => Math.max(latest, quote.asOfMs),
    0,
  );

  return (
    <>
      <div className="page-heading market-heading">
        <div>
          <h1>
            Market <span>overview</span>
          </h1>
          {showSnapshot && snapshotTime ? (
            <p>
              Snapshot at{" "}
              <time dateTime={new Date(snapshotTime).toISOString()}>
                {timeLabel(snapshotTime)} UTC
              </time>
            </p>
          ) : null}
        </div>
        {stocks?.length && restStream ? (
          <MarketBreadth stocks={stocks} streamId={restStream} />
        ) : null}
      </div>
      {stocks && restStream ? (
        <>
          {query.isError && (
            <p className="inline-message" role="status">
              Refresh failed. Showing the last available snapshot.
            </p>
          )}
          <StockDirectory stocks={stocks} streamId={restStream}>
            <button
              className="button"
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {query.isFetching ? "Refreshing…" : "Refresh data"}
            </button>
          </StockDirectory>
        </>
      ) : (
        <div className="panel">
          {query.isError ? (
            <StatusPanel title="Market data couldn't load" kind="error">
              <button
                className="button"
                type="button"
                onClick={() => void query.refetch()}
              >
                Try again
              </button>
            </StatusPanel>
          ) : (
            <StatusPanel
              title={
                query.isPaused
                  ? "Waiting for a network connection…"
                  : "Loading market data…"
              }
              kind="loading"
            />
          )}
        </div>
      )}
    </>
  );
}
