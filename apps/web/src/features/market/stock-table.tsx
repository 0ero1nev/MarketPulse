import type { StockWithQuote } from "@marketpulse/shared";
import { Link } from "react-router";
import { WatchButton } from "../watchlist/watch-button";
import {
  changeLabel,
  direction,
  price,
  priceChange,
} from "../../utils/market-format";

export type SortColumn = "symbol" | "name" | "price" | "change";
export type SortDirection = "ascending" | "descending";

export function StockTable({
  stocks,
  sortColumn,
  sortDirection,
}: {
  stocks: StockWithQuote[];
  sortColumn: SortColumn;
  sortDirection: SortDirection;
}) {
  return (
    <table className="market-table">
      <caption className="sr-only">Stock quotes in US dollars</caption>
      <thead>
        <tr>
          <th
            scope="col"
            aria-sort={
              sortColumn === "symbol" || sortColumn === "name"
                ? sortDirection
                : undefined
            }
          >
            Stock
          </th>
          <th
            scope="col"
            aria-sort={sortColumn === "price" ? sortDirection : undefined}
          >
            Price
          </th>
          <th
            scope="col"
            aria-sort={sortColumn === "change" ? sortDirection : undefined}
          >
            Change
          </th>
          <th className="star-column" scope="col">
            <span className="sr-only">Watchlist</span>{" "}
            <span aria-hidden="true">★</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {stocks.map(({ stock, quote }) => (
          <tr key={stock.symbol}>
            <th scope="row">
              <Link
                className="stock-link"
                to={`/stocks/${encodeURIComponent(stock.symbol)}`}
              >
                <span className="ticker">{stock.symbol}</span>{" "}
                <span className="company">{stock.name}</span>
              </Link>
            </th>
            <td className="numeric">{price(quote.priceCents)}</td>
            <td className={`numeric ${direction(priceChange(quote))}`}>
              {changeLabel(quote)}
            </td>
            <td className="star-column">
              <WatchButton symbol={stock.symbol} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
