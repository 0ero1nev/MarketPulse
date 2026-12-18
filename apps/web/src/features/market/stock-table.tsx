import type { StockWithQuote } from "@marketpulse/shared";
import { Fragment, useState } from "react";
import {
  TableRowSpacer,
  useTableRowWindow,
} from "../../components/table-row-window";
import { StockRow } from "./stock-row";

export type SortColumn = "symbol" | "name" | "price" | "change";
export type SortDirection = "ascending" | "descending";

export function StockTable({
  stocks,
  viewKey,
  streamId,
  sortColumn,
  sortDirection,
  onFocus,
  onBlur,
  onRemove,
}: {
  stocks: StockWithQuote[];
  viewKey: string;
  streamId: string;
  sortColumn: SortColumn;
  sortDirection: SortDirection | "other";
  onFocus: () => void;
  onBlur: () => void;
  onRemove?: () => void;
}) {
  const count = stocks.length;
  const [focusedSymbol, setFocusedSymbol] = useState<string>();
  const focusedIndex = focusedSymbol
    ? stocks.findIndex(({ stock }) => stock.symbol === focusedSymbol)
    : -1;
  const { scroller, header, virtualized, indices, updateWindow } =
    useTableRowWindow(count, focusedIndex, viewKey);

  return (
    <>
      {virtualized && (
        <p className="stock-render-count small-label">
          {indices.length} of {count} rows rendered
        </p>
      )}
      <div
        ref={scroller}
        className={`market-table-scroll${virtualized ? " market-table-windowed" : ""}`}
        role="region"
        aria-label="Stock quotes table scroll area"
        tabIndex={0}
        onScroll={updateWindow}
      >
        <table
          className="market-table"
          aria-rowcount={count + 1}
          onFocus={(event) => {
            const rowIndex = Number(
              event.target.closest("tr")?.getAttribute("aria-rowindex"),
            );
            setFocusedSymbol(stocks[rowIndex - 2]?.stock.symbol);
            if (!event.currentTarget.contains(event.relatedTarget)) onFocus();
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setFocusedSymbol(undefined);
              onBlur();
            }
          }}
        >
          <caption className="sr-only">Stock quotes in US dollars</caption>
          <thead ref={header}>
            <tr aria-rowindex={1}>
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
              <th scope="col" className="trade-column">
                Trade
              </th>
              <th className="star-column" scope="col">
                <span className="sr-only">Watchlist</span>{" "}
                <span aria-hidden="true">★</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {indices.map((index, position) => {
              const listing = stocks[index];
              if (!listing) return null;
              return (
                <Fragment key={listing.stock.symbol}>
                  <TableRowSpacer
                    columns={5}
                    rows={index - (indices[position - 1] ?? -1) - 1}
                  />
                  <StockRow
                    listing={listing}
                    rowIndex={index + 2}
                    streamId={streamId}
                    {...(onRemove ? { onRemove } : {})}
                  />
                </Fragment>
              );
            })}
            <TableRowSpacer
              columns={5}
              rows={count - (indices.at(-1) ?? -1) - 1}
            />
          </tbody>
        </table>
      </div>
    </>
  );
}
