import type { StockWithQuote } from "@marketpulse/shared";
import { priceChange } from "../../utils/market-format";

export function MarketBreadth({ stocks }: { stocks: StockWithQuote[] }) {
  const rising = stocks.filter(({ quote }) => priceChange(quote) > 0).length;
  const falling = stocks.filter(({ quote }) => priceChange(quote) < 0).length;
  return (
    <section className="breadth" aria-labelledby="breadth-heading">
      <h2 id="breadth-heading" className="small-label">
        Market breadth
      </h2>
      <dl>
        <div>
          <dt>Advancing</dt>
          <dd className="gain">↑ {rising}</dd>
        </div>
        <div>
          <dt>Declining</dt>
          <dd className="loss">↓ {falling}</dd>
        </div>
        <div>
          <dt>Unchanged</dt>
          <dd>{stocks.length - rising - falling}</dd>
        </div>
      </dl>
    </section>
  );
}
