import type { StockWithQuote } from "@marketpulse/shared";
import { StockRow } from "./stock-row";

export type SortColumn = "symbol" | "name" | "price" | "change";
export type SortDirection = "ascending" | "descending";

export function StockTable({
  stocks,
  streamId,
  sortColumn,
  sortDirection,
}: {
  stocks: StockWithQuote[];
  streamId: string;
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
        {stocks.map((listing) => (
          <StockRow
            key={listing.stock.symbol}
            listing={listing}
            streamId={streamId}
          />
        ))}
      </tbody>
    </table>
  );
}
