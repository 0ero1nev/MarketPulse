import {
  rangeSchema,
  symbolSchema,
  type StockResponse,
} from "@marketpulse/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import {
  EmptyState,
  ErrorState,
  PageLoader,
  RefreshingIndicator,
} from "../components/feedback";
import { QueryFeedback } from "../components/query-feedback";
import { TradeLinks } from "../features/portfolio/components/trade-links";
import { StockDetailSkeleton } from "../features/stock-detail/stock-detail-skeleton";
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
      <EmptyState title="Stock not found">
        <Link className="button" to="/">
          Browse market
        </Link>
      </EmptyState>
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
    return query.isError ? (
      <div className="panel">
        <ErrorState
          title="Stock details couldn't load"
          onRetry={() => void query.refetch()}
        />
      </div>
    ) : (
      <PageLoader
        label={
          query.isPaused
            ? "Waiting for a network connection…"
            : "Loading stock details…"
        }
      >
        <StockDetailSkeleton />
      </PageLoader>
    );
  }

  return (
    <>
      <StockHeading response={query.data} refreshing={query.isRefetching} />
      <QueryFeedback
        query={query}
        failure="Stock refresh failed. Showing the last available details."
      />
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

function StockHeading({
  response,
  refreshing,
}: {
  response: StockResponse;
  refreshing: boolean;
}) {
  const { stock } = response.data;
  const quote = useDisplayedQuote(response);
  return (
    <div className="page-heading stock-heading">
      <div>
        <div className="heading-feedback">
          <p className="small-label">
            {stock.exchange} / {stock.symbol}
          </p>
          {refreshing && <RefreshingIndicator>Refreshing…</RefreshingIndicator>}
        </div>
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
        <TradeLinks symbol={stock.symbol} />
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
