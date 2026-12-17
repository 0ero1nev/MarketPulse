import { useQuery } from "@tanstack/react-query";
import {
  ErrorState,
  LoadingButton,
  PageLoader,
  Skeleton,
} from "../components/feedback";
import { QueryFeedback } from "../components/query-feedback";
import {
  MarketBreadthSkeleton,
  StockListSkeleton,
} from "../features/market/directory-skeleton";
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

  const loading = !stocks && query.isPending;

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
          ) : loading ? (
            <p aria-hidden="true">
              <Skeleton width="10rem" />
            </p>
          ) : null}
        </div>
        {stocks?.length && restStream ? (
          <MarketBreadth stocks={stocks} streamId={restStream} />
        ) : loading ? (
          <div aria-hidden="true">
            <MarketBreadthSkeleton />
          </div>
        ) : null}
      </div>
      {stocks && restStream ? (
        <>
          <QueryFeedback
            query={query}
            failure="Market refresh failed. Showing the last available snapshot."
          />
          <StockDirectory stocks={stocks} streamId={restStream}>
            {query.isRefetching && (
              <span className="sr-only" role="status">
                Refreshing market data…
              </span>
            )}
            <LoadingButton
              className="button directory-refresh"
              pending={query.isRefetching}
              pendingLabel="Refreshing…"
              disabled={query.isPaused}
              onClick={() => void query.refetch({ cancelRefetch: false })}
            >
              Refresh data
            </LoadingButton>
          </StockDirectory>
        </>
      ) : query.isError ? (
        <div className="panel">
          <ErrorState
            title="Market data couldn't load"
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : (
        <PageLoader
          label={
            query.isPaused
              ? "Waiting for a network connection…"
              : "Loading market data…"
          }
        >
          <StockListSkeleton />
        </PageLoader>
      )}
    </>
  );
}
