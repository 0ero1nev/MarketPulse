import { ranges, type HistoryResponse, type Range } from "@marketpulse/shared";
import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, ErrorState } from "../../components/feedback";
import { QueryFeedback } from "../../components/query-feedback";
import { historyQuery } from "../../services/api/market";
import { useMarketStore } from "../../stores/market-store";
import { projectHistory } from "./project-history";
import { PriceChart } from "./price-chart";

export function HistoryPanel({
  symbol,
  range,
  setRange,
}: {
  symbol: string;
  range: Range;
  setRange: (range: Range) => void;
}) {
  return (
    <section className="panel history-panel" aria-labelledby="history-heading">
      <header className="panel-header">
        <h2 id="history-heading">Price history</h2>
        <div className="range-group" role="group" aria-label="Chart range">
          {ranges.map((period) => (
            <button
              className="range-button"
              key={period}
              type="button"
              aria-pressed={period === range}
              onClick={() => setRange(period)}
            >
              {period}
            </button>
          ))}
        </div>
      </header>
      <HistoryContent symbol={symbol} range={range} />
    </section>
  );
}

function HistoryContent({ symbol, range }: { symbol: string; range: Range }) {
  const history = useQuery(historyQuery(symbol, range));
  const { refetch, isFetching, isError } = history;
  const stream = useMarketStore((state) => state.streamId);
  const revisions = useMarketStore(
    (state) => state.bySymbol[symbol]?.revisions,
  );
  const data =
    !stream || stream === history.data?.streamId ? history.data : undefined;
  const projection = useMemo(
    () => (data && revisions ? projectHistory(data, revisions) : undefined),
    [data, revisions],
  );
  const needsRefresh = projection?.refresh ?? false;
  const requested = useRef<HistoryResponse | undefined>(undefined);

  useEffect(() => {
    requested.current = undefined;
  }, [symbol, range, stream]);

  useEffect(() => {
    if (
      !needsRefresh ||
      !data ||
      isFetching ||
      isError ||
      requested.current === data
    )
      return;
    requested.current = data;
    void refetch({ cancelRefetch: false });
  }, [needsRefresh, data, isFetching, isError, refetch]);

  const failed = !data && isError && !isFetching && !history.isPaused;
  const loading = !data && !failed;

  return (
    <PriceChart
      key={`${symbol}:${range}:${data?.streamId ?? ""}`}
      symbol={symbol}
      range={range}
      streamId={data?.streamId}
      candles={data?.candles}
      tail={projection?.tail}
      {...(loading
        ? {
            loadingLabel: history.isPaused
              ? "Waiting for a network connection…"
              : "Loading price history…",
          }
        : {})}
      feedback={
        data && (
          <QueryFeedback
            query={history}
            refreshing="Refreshing price history…"
            failure="Price history refresh failed. Showing the last available history."
            retryLabel="Retry chart"
          />
        )
      }
    >
      {failed ? (
        <ErrorState
          title="Price history couldn't load"
          retryLabel="Retry chart"
          onRetry={() => void refetch()}
        />
      ) : data && !data.candles.length ? (
        <EmptyState title="No price history in this range">
          <p>Choose another range to look for available prices.</p>
        </EmptyState>
      ) : null}
    </PriceChart>
  );
}
