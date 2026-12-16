import {
  rangeSchema,
  symbolSchema,
  type StockResponse,
} from "@marketpulse/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { StatusPanel } from "../components/status-panel";
import { HistoryPanel } from "../features/stock-detail/history-panel";
import { WatchButton } from "../features/watchlist/watch-button";
import { useMarketInterest } from "../services/websocket/use-market-interest";
import { selectQuote, useMarketStore } from "../stores/market-store";
import { MarketApiError, stockQuery } from "../services/api/market";
import {
  changeAmount,
  changeLabel,
  direction,
  price,
  priceChange,
  timeLabel,
} from "../utils/market-format";

function MissingStock() {
  return (
    <div className="panel">
      <StatusPanel title="Stock not found">
        <Link className="button" to="/">
          Browse market
        </Link>
      </StatusPanel>
    </div>
  );
}

function StockProfile({ symbol }: { symbol: string }) {
  const [params, setParams] = useSearchParams();
  const range = rangeSchema.catch("1D").parse(params.get("range"));
  const query = useQuery(stockQuery(symbol));
  useMarketInterest(query.data ? [symbol] : []);
  if (!query.data) {
    if (query.error instanceof MarketApiError && query.error.status === 404)
      return <MissingStock />;
    return (
      <div className="panel">
        {query.isError ? (
          <StatusPanel title="Stock details couldn't load" kind="error">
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
                : "Loading stock details…"
            }
            kind="loading"
          />
        )}
      </div>
    );
  }

  return (
    <>
      <StockHeading response={query.data} />
      {query.isError && (
        <p className="inline-message" role="status">
          Showing the last available quote.
        </p>
      )}
      <div className="detail-layout">
        <HistoryPanel
          symbol={symbol}
          range={range}
          setRange={(next) => {
            if (next === range) return;
            const updated = new URLSearchParams(params);
            updated.set("range", next);
            setParams(updated);
          }}
        />
        <StockInformation response={query.data} />
      </div>
    </>
  );
}

function useDisplayedQuote({ data, streamId }: StockResponse) {
  return useMarketStore((state) =>
    selectQuote(state, data.stock.symbol, data.quote, streamId),
  );
}

function StockHeading({ response }: { response: StockResponse }) {
  const { stock } = response.data;
  const quote = useDisplayedQuote(response);
  return (
    <div className="page-heading stock-heading">
      <div>
        <p className="small-label">
          {stock.exchange} / {stock.symbol}
        </p>
        <h1>{stock.name}</h1>
        {quote ? (
          <>
            <p className="detail-quote numeric">
              {price(quote.priceCents)}{" "}
              <span className="currency">{stock.currency}</span>
            </p>
            <p className={`numeric ${direction(priceChange(quote))}`}>
              {changeAmount(quote)} ({changeLabel(quote)}){" "}
              <span className="change-period">today</span>
            </p>
          </>
        ) : (
          <p>Waiting for a quote…</p>
        )}
      </div>
      <WatchButton symbol={stock.symbol} />
    </div>
  );
}

function StockInformation({ response }: { response: StockResponse }) {
  const { stock } = response.data;
  const quote = useDisplayedQuote(response);
  return (
    <section className="panel stock-info" aria-labelledby="stock-info-heading">
      <header className="panel-header">
        <h2 id="stock-info-heading">Stock information</h2>
      </header>
      <dl className="info-list">
        <div>
          <dt>Symbol</dt>
          <dd>{stock.symbol}</dd>
        </div>
        <div>
          <dt>Exchange</dt>
          <dd>{stock.exchange}</dd>
        </div>
        <div>
          <dt>Sector</dt>
          <dd>{stock.sector}</dd>
        </div>
        <div>
          <dt>Previous close</dt>
          <dd className="numeric">
            {quote ? price(quote.previousCloseCents) : "—"}
          </dd>
        </div>
        <div>
          <dt>Quote time</dt>
          <dd className="numeric">
            {quote ? (
              <time dateTime={new Date(quote.asOfMs).toISOString()}>
                {timeLabel(quote.asOfMs)} UTC
              </time>
            ) : (
              "—"
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export default function StockDetailPage() {
  const result = symbolSchema.safeParse(useParams().symbol?.toUpperCase());
  return (
    <>
      <Link className="back-link" to="/">
        ← Market
      </Link>
      {result.success ? (
        <StockProfile symbol={result.data} />
      ) : (
        <MissingStock />
      )}
    </>
  );
}
