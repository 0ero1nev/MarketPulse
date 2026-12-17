import type { StocksResponse } from "@marketpulse/shared";
import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useMarketInterest } from "../../../services/websocket/use-market-interest";
import { selectQuote, useMarketStore } from "../../../stores/market-store";
import type { Ledger } from "../domain/ledger";
import { utcDay, valuationSymbols, valuePortfolio } from "../domain/valuation";

export function usePortfolioClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: number;
    function update() {
      window.clearTimeout(timer);
      const now = Date.now();
      setNow(now);
      // Let the simulator publish its new minute bucket before refreshing history.
      timer = window.setTimeout(update, 60_000 - (now % 60_000) + 2_500);
    }
    update();
    window.addEventListener("focus", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return now;
}

export function usePortfolioMarket(
  ledger: Ledger,
  universe: StocksResponse | undefined,
  now: number,
) {
  const today = utcDay(now);
  const symbols = useMemo(
    () => valuationSymbols(ledger, today),
    [ledger, today],
  );
  const fallbacks = useMemo(
    () =>
      new Map(
        universe?.stocks.map(({ stock, quote }) => [stock.symbol, quote]),
      ),
    [universe],
  );
  useMarketInterest(symbols.filter((symbol) => fallbacks.has(symbol)));
  const quotes = useMarketStore(
    useShallow((state) =>
      symbols.map((symbol) =>
        selectQuote(state, symbol, fallbacks.get(symbol), universe?.streamId),
      ),
    ),
  );

  return useMemo(() => {
    const marks = new Map(
      quotes.flatMap((quote) =>
        quote ? [[quote.symbol, quote] as const] : [],
      ),
    );
    return valuePortfolio(ledger, marks, today);
  }, [ledger, quotes, today]);
}
