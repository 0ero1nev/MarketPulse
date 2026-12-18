import type { StockWithQuote } from "@marketpulse/shared";
import {
  Fragment,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { StockRow } from "./stock-row";

export type SortColumn = "symbol" | "name" | "price" | "change";
export type SortDirection = "ascending" | "descending";

const overscan = 3;

function RowSpacer({ rows }: { rows: number }) {
  if (!rows) return null;
  return (
    <tr className="stock-table-spacer" aria-hidden="true">
      <td
        colSpan={4}
        style={{ height: `calc(${rows} * var(--stock-row-height))` }}
      />
    </tr>
  );
}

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
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLTableSectionElement>(null);
  const previousView = useRef(viewKey);
  const count = stocks.length;
  const virtualized = count > 8;
  const [rowWindow, setRowWindow] = useState({ start: 0, end: 8 + overscan });
  const [focusedSymbol, setFocusedSymbol] = useState<string>();

  const updateWindow = useCallback(() => {
    const viewport = scroller.current;
    if (!virtualized || !viewport || !header.current) return;
    const rowHeight = Number.parseFloat(
      getComputedStyle(viewport).getPropertyValue("--stock-row-height"),
    );
    if (!rowHeight) return;
    const offset = Math.max(0, viewport.scrollTop);
    const height = viewport.clientHeight - header.current.offsetHeight;
    const start = Math.max(0, Math.floor(offset / rowHeight) - overscan);
    const end = Math.ceil((offset + height) / rowHeight) + overscan;
    setRowWindow((current) =>
      current.start === start && current.end === end ? current : { start, end },
    );
  }, [virtualized]);

  useLayoutEffect(() => {
    const viewport = scroller.current;
    if (!viewport) return;
    if (previousView.current !== viewKey) {
      previousView.current = viewKey;
      viewport.scrollTop = 0;
    }
    if (!virtualized) return;
    updateWindow();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWindow);
    observer.observe(viewport);
    if (header.current) observer.observe(header.current);
    return () => observer.disconnect();
  }, [count, updateWindow, viewKey, virtualized]);

  const focusedIndex = focusedSymbol
    ? stocks.findIndex(({ stock }) => stock.symbol === focusedSymbol)
    : -1;
  const start = virtualized ? Math.min(rowWindow.start, count - 1) : 0;
  const end = virtualized ? Math.min(rowWindow.end, count) : count;
  const indices = Array.from({ length: end - start }, (_, i) => start + i);
  // Keep the active control mounted when pointer or touch scrolling moves it offscreen.
  if (focusedIndex >= 0 && focusedIndex < start) indices.unshift(focusedIndex);
  if (focusedIndex >= end) indices.push(focusedIndex);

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
                  <RowSpacer rows={index - (indices[position - 1] ?? -1) - 1} />
                  <StockRow
                    listing={listing}
                    rowIndex={index + 2}
                    streamId={streamId}
                    {...(onRemove ? { onRemove } : {})}
                  />
                </Fragment>
              );
            })}
            <RowSpacer rows={count - (indices.at(-1) ?? -1) - 1} />
          </tbody>
        </table>
      </div>
    </>
  );
}
