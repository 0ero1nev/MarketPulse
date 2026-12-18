import type { StocksResponse } from "@marketpulse/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import {
  ErrorState,
  LoadingButton,
  RefreshingIndicator,
} from "../../../components/feedback";
import { QueryFeedback } from "../../../components/query-feedback";
import { SelectControl } from "../../../components/select-control";
import { stockQuery } from "../../../services/api/market";
import { simulateLoading } from "../../../services/loading-simulation";
import { useMarketInterest } from "../../../services/websocket/use-market-interest";
import { selectQuote, useMarketStore } from "../../../stores/market-store";
import { money } from "../domain/format";
import { cent, parseUnits, type Transaction } from "../domain/ledger";
import { markValue } from "../domain/valuation";
import { useTransactionSignal } from "../hooks/use-transaction-signal";
import { usePortfolio } from "../stores/portfolio-store";

interface QuotedOrder {
  symbol: string;
  side: Transaction["side"];
  quantity: string;
  priceCents: number;
  streamId: string | undefined;
  signal: AbortSignal;
}

const sharePresets = ["1", "5", "10"];

export function StockTradeForm({
  symbol,
  side,
  titleId,
}: {
  symbol: string;
  side: Transaction["side"];
  titleId: string;
}) {
  const query = useQuery(stockQuery(symbol));
  const universe = query.data && {
    streamId: query.data.streamId,
    stocks: [query.data.data],
  };
  return (
    <>
      <TradeForm
        universe={universe}
        loading={query.isPending}
        paused={query.isPaused}
        initialSymbol={symbol}
        initialSide={side}
        headingId={titleId}
        fixed
      />
      {query.data ? (
        <QueryFeedback
          query={query}
          refreshing="Refreshing quote…"
          failure="Quote refresh failed."
          retryLabel="Retry quote"
        />
      ) : query.isError ? (
        <ErrorState
          title="The stock quote couldn't load"
          retryLabel="Retry quote"
          onRetry={() => void query.refetch()}
        />
      ) : null}
    </>
  );
}

export function SimulatedTrade({
  universe,
  loading,
  prefill,
}: {
  universe: StocksResponse | undefined;
  loading: boolean;
  prefill?: { symbol: string; side: "buy" | "sell" } | undefined;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const focusRequested = Boolean(prefill) && !loading;
  useEffect(() => {
    if (!focusRequested) return;
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [focusRequested]);

  return (
    <section className="panel" aria-labelledby="simulated-trade-heading">
      <header className="panel-header">
        <h2
          id="simulated-trade-heading"
          ref={heading}
          tabIndex={-1}
          className="trade-heading"
        >
          Simulated trade
        </h2>
      </header>
      <TradeForm
        universe={universe}
        loading={loading}
        initialSymbol={prefill?.symbol ?? ""}
        initialSide={prefill?.side === "sell" ? "SELL" : "BUY"}
        headingId="simulated-trade-heading"
      />
    </section>
  );
}

function TradeForm({
  universe,
  loading,
  paused = false,
  initialSymbol,
  initialSide,
  headingId,
  fixed = false,
}: {
  universe: Pick<StocksResponse, "stocks" | "streamId"> | undefined;
  loading: boolean;
  paused?: boolean;
  initialSymbol: string;
  initialSide: Transaction["side"];
  headingId: string;
  fixed?: boolean;
}) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [side, setSide] = useState(initialSide);
  const [quantity, setQuantity] = useState("");
  const stock = universe?.stocks.find(({ stock }) => stock.symbol === symbol);
  useMarketInterest(stock ? [symbol] : []);
  const quote = useMarketStore((state) =>
    stock
      ? selectQuote(state, symbol, stock.quote, universe?.streamId)
      : undefined,
  );
  const status = useMarketStore((state) => state.status);
  const streamId = useMarketStore((state) => state.streamId);
  const lifetime = useTransactionSignal();
  const submitting = useRef(false);
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: async ({ signal, streamId, ...order }: QuotedOrder) => {
      const latency = simulateLoading("transaction", signal);
      if (latency) await latency;
      signal.throwIfAborted();
      const market = useMarketStore.getState();
      if (market.status !== "live" || market.streamId !== streamId) {
        throw new Error(
          "The live quote changed streams or disconnected. Try again when the feed is live.",
        );
      }
      return usePortfolio.getState().execute(order);
    },
    onSuccess: (_, { signal }) => {
      if (!signal.aborted) setQuantity("");
    },
  });
  const priceCents = mutation.isPending
    ? mutation.variables?.priceCents
    : quote?.priceCents;
  const shares = parseUnits(quantity.trim());
  const estimatedTotal =
    priceCents !== undefined && shares !== undefined
      ? markValue(shares, priceCents)
      : undefined;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const signal = lifetime.current?.signal;
    if (
      submitting.current ||
      !signal ||
      signal.aborted ||
      !quote ||
      status !== "live"
    )
      return;
    submitting.current = true;
    try {
      await mutation.mutateAsync({
        signal,
        streamId,
        symbol: quote.symbol,
        side,
        quantity: quantity.trim(),
        priceCents: quote.priceCents,
      });
    } catch {
      // Preserve the order fields for correction or retry.
    } finally {
      submitting.current = false;
    }
  }

  return (
    <form
      className="portfolio-panel-body"
      aria-labelledby={headingId}
      onSubmit={submit}
    >
      {fixed && <p className="muted">Simulated trade</p>}
      <fieldset
        className={fixed ? "dialog-quantity" : "portfolio-fields trade-fields"}
        disabled={(!fixed && !universe?.stocks.length) || mutation.isPending}
      >
        {!fixed && (
          <>
            <label className="field">
              <span>Stock</span>
              <SelectControl
                name="symbol"
                value={stock ? symbol : ""}
                required
                onChange={(event) => setSymbol(event.currentTarget.value)}
              >
                <option value="" disabled>
                  Choose a stock
                </option>
                {universe?.stocks.map(({ stock }) => (
                  <option key={stock.symbol} value={stock.symbol}>
                    {stock.symbol} · {stock.name}
                  </option>
                ))}
              </SelectControl>
            </label>
            <label className="field">
              <span>Side</span>
              <SelectControl
                name="side"
                value={side}
                onChange={(event) =>
                  setSide(event.currentTarget.value === "SELL" ? "SELL" : "BUY")
                }
              >
                <option value="BUY">Buy</option>
                <option value="SELL">Sell</option>
              </SelectControl>
            </label>
          </>
        )}
        <label className="field">
          <span>Quantity (shares)</span>
          <input
            name="quantity"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Enter number of shares"
            required
            value={quantity}
            onChange={(event) => setQuantity(event.currentTarget.value)}
          />
        </label>
        {fixed && (
          <div
            className="trade-quantities"
            role="group"
            aria-label="Quick share quantities"
          >
            {sharePresets.map((count) => (
              <button
                key={count}
                type="button"
                className="button"
                aria-pressed={quantity === count}
                onClick={() => setQuantity(count)}
              >
                {count} {count === "1" ? "share" : "shares"}
              </button>
            ))}
          </div>
        )}
      </fieldset>
      <dl className="trade-quote">
        <div>
          <dt>Price per share</dt>
          <dd className="numeric">
            {money(
              priceCents === undefined ? undefined : BigInt(priceCents) * cent,
            )}
          </dd>
        </div>
        <div>
          <dt>{side === "BUY" ? "Estimated cost" : "Estimated proceeds"}</dt>
          <dd className="numeric">{money(estimatedTotal)}</dd>
        </div>
      </dl>
      {loading ? (
        <RefreshingIndicator paused={paused}>
          {paused ? "Waiting for a network connection…" : "Loading quote…"}
        </RefreshingIndicator>
      ) : universe?.stocks.length ? (
        <p className="muted">
          {symbol && !stock
            ? `${symbol} is unavailable for trading. Choose another stock.`
            : status === "live"
              ? "Orders use the simulated quote at submission."
              : "Trading resumes when live quotes return."}
        </p>
      ) : (
        !fixed && (
          <p className="muted">Trading requires an available stock list.</p>
        )
      )}
      {mutation.isError && (
        <p className="inline-message" role="alert">
          {mutation.error.message}
        </p>
      )}
      <div className="portfolio-actions trade-actions">
        <LoadingButton
          type="submit"
          className="button button-primary"
          pending={mutation.isPending}
          pendingLabel="Placing simulated trade…"
          disabled={!quote || status !== "live"}
        >
          {fixed
            ? side === "BUY"
              ? "Confirm buy"
              : "Confirm sell"
            : "Place simulated trade"}
        </LoadingButton>
        <span
          role="status"
          className={mutation.isPending ? "sr-only" : undefined}
        >
          {mutation.isPending
            ? "Placing simulated trade…"
            : mutation.data
              ? `${mutation.data.side === "BUY" ? "Bought" : "Sold"} ${mutation.data.quantity} ${mutation.data.symbol} at $${mutation.data.price} per share.`
              : ""}
        </span>
      </div>
    </form>
  );
}
