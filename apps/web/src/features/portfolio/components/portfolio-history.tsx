import { rangeSettings, ranges, type Range } from "@marketpulse/shared";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorState } from "../../../components/feedback";
import { QueryFeedback } from "../../../components/query-feedback";
import { historyQuery } from "../../../services/api/market";
import { useMarketStore } from "../../../stores/market-store";
import { PriceChart } from "../../stock-detail/price-chart";
import { money } from "../domain/format";
import { historySymbols, portfolioHistory } from "../domain/history";
import { cent, roundedDivision, type Ledger } from "../domain/ledger";

export function PortfolioHistory({
  ledger,
  now,
}: {
  ledger: Ledger;
  now: number;
}) {
  const [range, setRange] = useState<Range>("1D");
  const stream = useMarketStore((state) => state.streamId);
  const interval = rangeSettings[range].bucketSeconds * 1_000;
  const bucket = Math.floor(now / interval) * interval;
  const symbols = useMemo(
    () => historySymbols(ledger, range, bucket),
    [ledger, range, bucket],
  );
  const client = useQueryClient();
  const previous = useRef({ range, bucket });
  useEffect(() => {
    if (
      previous.current.range === range &&
      previous.current.bucket !== bucket
    ) {
      for (const symbol of symbols) {
        void client.refetchQueries(
          {
            queryKey: historyQuery(symbol, range).queryKey,
            exact: true,
            type: "active",
          },
          { cancelRefetch: false },
        );
      }
    }
    previous.current = { range, bucket };
  }, [bucket, client, range, symbols]);

  const results = useQueries({
    queries: symbols.map((symbol) => historyQuery(symbol, range)),
    combine: (queries) => ({
      data: queries.flatMap(({ data }) => (data ? [data] : [])),
      isError: queries.some(({ isError }) => isError),
      isFetching: queries.some(({ isFetching }) => isFetching),
      isPaused: queries.some(({ isPaused }) => isPaused),
      refetch: () =>
        queries
          .filter(({ isError }) => isError)
          .forEach(({ refetch }) => void refetch({ cancelRefetch: false })),
    }),
  });
  const revision = stream ?? results.data[0]?.streamId;
  const ready =
    results.data.length === symbols.length &&
    results.data.every(({ streamId }) => streamId === revision);
  const data = useMemo(() => {
    if (!ready) return;
    const history = portfolioHistory(ledger, results.data, range, bucket);
    return {
      missing: history.missing,
      points: history.points.map((point) => ({
        ...point,
        closeCents: Number(roundedDivision(point.marketValue, cent)),
      })),
    };
  }, [bucket, ledger, range, ready, results.data]);

  const failed =
    !data && results.isError && !results.isFetching && !results.isPaused;

  return (
    <section
      className="panel history-panel"
      aria-labelledby="portfolio-history-heading"
    >
      <header className="panel-header">
        <h2 id="portfolio-history-heading">
          Historical portfolio market value
        </h2>
        <div
          className="range-group"
          role="group"
          aria-label="Portfolio history range"
        >
          {ranges.map((period) => (
            <button
              key={period}
              type="button"
              className="range-button"
              aria-pressed={period === range}
              onClick={() => setRange(period)}
            >
              {period}
            </button>
          ))}
        </div>
      </header>
      <div className="portfolio-panel-body">
        <p className="muted">
          Completed UTC intervals. Net trades show purchases minus sale proceeds
          for each interval. Market value includes the effect of trading and
          does not measure investment return.
        </p>
        {!!data?.missing && (
          <p className="muted" role="status">
            {data.missing}{" "}
            {data.missing === 1 ? "interval omitted" : "intervals omitted"}{" "}
            because a held stock had no completed price.
          </p>
        )}
      </div>
      <PriceChart
        key={`${range}:${revision ?? ""}:${symbols.join(",")}`}
        symbol="PORTFOLIO"
        title="Historical portfolio market value chart"
        range={range}
        streamId={revision}
        candles={data?.points}
        help="Hover or use ← and → to inspect interval-end market value and net trades. The date marks the start of the interval."
        readout={(point) => `Net trades ${money(point.tradeFlow, true)}`}
        {...(!data && !failed
          ? {
              loadingLabel: results.isPaused
                ? "Waiting for a network connection…"
                : "Loading portfolio history…",
            }
          : {})}
        feedback={
          data && (
            <QueryFeedback
              query={results}
              refreshing="Refreshing portfolio history…"
              failure="Portfolio history refresh failed. Showing the last available history."
              retryLabel="Retry history"
            />
          )
        }
      >
        {failed ? (
          <ErrorState
            title="Portfolio history couldn't load"
            retryLabel="Retry history"
            onRetry={results.refetch}
          />
        ) : data && !data.points.length ? (
          <EmptyState title="No historical values in this range">
            <p>
              Values appear after a pricing interval completes. Try a longer
              range for older activity.
            </p>
          </EmptyState>
        ) : null}
      </PriceChart>
    </section>
  );
}
