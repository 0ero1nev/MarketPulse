import { ranges, type Range } from "@marketpulse/shared";
import { useQuery } from "@tanstack/react-query";
import { StatusPanel } from "../../components/status-panel";
import { historyQuery } from "../../services/api/market";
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
  const history = useQuery(historyQuery(symbol, range));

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
      {history.isError && history.data && (
        <p className="inline-message history-notice" role="status">
          Showing the last available history.
        </p>
      )}
      <PriceChart symbol={symbol} range={range} candles={history.data?.candles}>
        {history.data ? null : history.isError ? (
          <StatusPanel title="Price history couldn't load" kind="error">
            <button
              className="button"
              type="button"
              onClick={() => void history.refetch()}
            >
              Retry chart
            </button>
          </StatusPanel>
        ) : (
          <StatusPanel
            title={
              history.isPaused
                ? "Waiting for a network connection…"
                : "Loading price history…"
            }
            kind="loading"
          />
        )}
      </PriceChart>
    </section>
  );
}
