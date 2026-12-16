import type { StockWithQuote } from "@marketpulse/shared";
import { useShallow } from "zustand/react/shallow";
import { selectQuote, useMarketStore } from "../../stores/market-store";
import { priceChange } from "../../utils/market-format";

export function MarketBreadth({
  stocks,
  streamId,
}: {
  stocks: StockWithQuote[];
  streamId: string;
}) {
  const [rising, falling, flat] = useMarketStore(
    useShallow((state) => {
      let rising = 0;
      let falling = 0;
      let flat = 0;
      for (const { stock, quote: fallback } of stocks) {
        const quote = selectQuote(state, stock.symbol, fallback, streamId);
        if (!quote) continue;
        const change = priceChange(quote);
        if (change > 0) rising++;
        else if (change < 0) falling++;
        else flat++;
      }
      return [rising, falling, flat] as const;
    }),
  );

  return (
    <section className="breadth" aria-labelledby="breadth-heading">
      <h2 id="breadth-heading" className="small-label">
        Market breadth
      </h2>
      <dl>
        <div>
          <dt>Advancing</dt>
          <dd className="gain">
            <span className="breadth-arrow" aria-hidden="true" />
            <span>{rising}</span>
          </dd>
        </div>
        <div>
          <dt>Declining</dt>
          <dd className="loss">
            <span
              className="breadth-arrow breadth-arrow-down"
              aria-hidden="true"
            />
            <span>{falling}</span>
          </dd>
        </div>
        <div>
          <dt>Unchanged</dt>
          <dd>{flat}</dd>
        </div>
      </dl>
    </section>
  );
}
