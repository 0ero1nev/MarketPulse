import type { StockWithQuote } from "@marketpulse/shared";
import { memo, useId } from "react";
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { selectQuote, useMarketStore } from "../../stores/market-store";
import {
  changeLabel,
  direction,
  price,
  priceChange,
} from "../../utils/market-format";
import { WatchButton } from "../watchlist/watch-button";
import { TradeLinks } from "../portfolio/components/trade-links";

export const StockRow = memo(function StockRow({
  listing: { stock, quote: fallback },
  rowIndex,
  streamId,
  onRemove,
}: {
  listing: StockWithQuote;
  rowIndex?: number;
  streamId: string;
  onRemove?: () => void;
}) {
  const stockLabel = useId();
  const [priceCents, previousCloseCents, movement, animationKey] =
    useMarketStore(
      useShallow((state) => {
        const quote = selectQuote(state, stock.symbol, fallback, streamId);
        const entry = state.bySymbol[stock.symbol];
        const movement = entry?.quote === quote ? entry?.movement : undefined;
        return [
          quote?.priceCents,
          quote?.previousCloseCents,
          movement,
          movement && quote ? `${state.streamId}-${quote.sequence}` : "price",
        ] as const;
      }),
    );

  const quote =
    priceCents !== undefined && previousCloseCents !== undefined
      ? { priceCents, previousCloseCents }
      : undefined;

  return (
    <tr aria-rowindex={rowIndex}>
      <th scope="row" aria-labelledby={stockLabel}>
        <div className="stock-row-identity">
          <Link
            className="stock-link"
            id={stockLabel}
            to={`/stocks/${encodeURIComponent(stock.symbol)}`}
          >
            <span className="ticker">{stock.symbol}</span>{" "}
            <span className="company" title={stock.name}>
              {stock.name}
            </span>
          </Link>
          <TradeLinks symbol={stock.symbol} />
        </div>
      </th>
      <td className="numeric">
        {quote ? (
          <span
            className="tick-price"
            key={animationKey}
            data-movement={movement}
          >
            <span className="tick-direction" aria-hidden="true">
              {movement === "up" ? "↑" : movement === "down" ? "↓" : null}
            </span>
            {price(quote.priceCents)}
          </span>
        ) : (
          "—"
        )}
      </td>
      <td className={`numeric ${quote ? direction(priceChange(quote)) : ""}`}>
        {quote ? changeLabel(quote) : "—"}
      </td>
      <td className="star-column">
        <WatchButton
          symbol={stock.symbol}
          {...(onRemove ? { onRemove } : {})}
        />
      </td>
    </tr>
  );
});
