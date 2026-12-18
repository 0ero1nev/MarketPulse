import type { StocksResponse } from "@marketpulse/shared";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import {
  LoadingButton,
  RefreshingIndicator,
} from "../../../components/feedback";
import { SelectControl } from "../../../components/select-control";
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

export function SimulatedTrade({
  universe,
  loading,
  prefill,
}: {
  universe: StocksResponse | undefined;
  loading: boolean;
  prefill?: { symbol: string; side: "buy" | "sell" } | undefined;
}) {
  const [symbol, setSymbol] = useState(prefill?.symbol ?? "");
  const [side, setSide] = useState<Transaction["side"]>(
    prefill?.side === "sell" ? "SELL" : "BUY",
  );
  const [quantity, setQuantity] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const focusRequested = Boolean(prefill) && !loading;
  useEffect(() => {
    if (!focusRequested) return;
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [focusRequested]);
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
      <form
        className="portfolio-panel-body"
        aria-labelledby="simulated-trade-heading"
        onSubmit={submit}
      >
        <fieldset
          className="portfolio-fields trade-fields"
          disabled={!universe?.stocks.length || mutation.isPending}
        >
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
          <label className="field">
            <span>Quantity</span>
            <input
              name="quantity"
              inputMode="decimal"
              autoComplete="off"
              required
              value={quantity}
              onChange={(event) => setQuantity(event.currentTarget.value)}
            />
          </label>
        </fieldset>
        <dl className="trade-quote">
          <div>
            <dt>Price per share</dt>
            <dd className="numeric">
              {money(
                priceCents === undefined
                  ? undefined
                  : BigInt(priceCents) * cent,
              )}
            </dd>
          </div>
          <div>
            <dt>{side === "BUY" ? "Estimated cost" : "Estimated proceeds"}</dt>
            <dd className="numeric">{money(estimatedTotal)}</dd>
          </div>
        </dl>
        {loading ? (
          <RefreshingIndicator>Loading stocks for trading…</RefreshingIndicator>
        ) : universe?.stocks.length ? (
          <p className="muted">
            {symbol && !stock
              ? `${symbol} is unavailable for trading. Choose another stock.`
              : status === "live"
                ? "Orders use the simulated quote at submission."
                : "Trading resumes when live quotes return."}
          </p>
        ) : (
          <p className="muted">Trading requires an available stock list.</p>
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
            Place simulated trade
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
    </section>
  );
}
