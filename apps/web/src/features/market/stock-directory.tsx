import type { Quote, StockWithQuote } from "@marketpulse/shared";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { selectQuote, useMarketStore } from "../../stores/market-store";
import { SelectControl } from "../../components/select-control";
import { EmptyState } from "../../components/feedback";
import { relativeChange } from "../../utils/market-format";
import { StockTable, type SortColumn, type SortDirection } from "./stock-table";

const sorts = {
  ticker: ["symbol", "ascending", "Ticker (A–Z)"],
  company: ["name", "ascending", "Company (A–Z)"],
  priceHigh: ["price", "descending", "Price (high to low)"],
  priceLow: ["price", "ascending", "Price (low to high)"],
  gainers: ["change", "descending", "Change (high to low)"],
  losers: ["change", "ascending", "Change (low to high)"],
} as const satisfies Record<string, [SortColumn, SortDirection, string]>;
type Sort = keyof typeof sorts;

const stockOrder = new Intl.Collator("en-US");
const bySymbol = (a: StockWithQuote, b: StockWithQuote) =>
  stockOrder.compare(a.stock.symbol, b.stock.symbol);
const readValue = {
  price: (quote: Quote) => quote.priceCents,
  change: relativeChange,
};

export function StockDirectory({
  stocks,
  streamId,
  children,
  title = "Stock directory",
  onRemove,
}: {
  stocks: StockWithQuote[];
  streamId: string;
  children?: ReactNode;
  title?: string;
  onRemove?: () => void;
}) {
  const searchField = useRef<HTMLInputElement>(null);
  const [heldOrder, setHeldOrder] = useState<string[]>();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("ticker");
  const [column, direction] = sorts[sort];
  const term = search.trim().toLowerCase();
  const matching = useMemo(
    () =>
      stocks.filter(
        ({ stock }) =>
          stock.symbol.toLowerCase().includes(term) ||
          stock.name.toLowerCase().includes(term),
      ),
    [stocks, term],
  );

  const multiplier = direction === "ascending" ? 1 : -1;
  const stableOrder = useMemo(() => {
    if (column === "price" || column === "change") return matching;
    return [...matching].sort(
      (a, b) =>
        (column === "name"
          ? stockOrder.compare(a.stock.name, b.stock.name)
          : bySymbol(a, b)) * multiplier || bySymbol(a, b),
    );
  }, [column, matching, multiplier]);
  const heldStocks = useMemo(() => {
    if (!heldOrder) return undefined;
    const ranks = new Map(heldOrder.map((symbol, index) => [symbol, index]));
    return [...matching].sort(
      (a, b) =>
        (ranks.get(a.stock.symbol) ?? ranks.size) -
          (ranks.get(b.stock.symbol) ?? ranks.size) || bySymbol(a, b),
    );
  }, [heldOrder, matching]);
  const ordered = useMarketStore(
    useShallow((state) => {
      if (column === "symbol" || column === "name") return stableOrder;
      if (heldStocks) return heldStocks;
      return [...stableOrder].sort((a, b) => {
        const first = selectQuote(state, a.stock.symbol, a.quote, streamId);
        const second = selectQuote(state, b.stock.symbol, b.quote, streamId);
        if (first && second)
          return (
            (readValue[column](first) - readValue[column](second)) *
              multiplier || bySymbol(a, b)
          );
        return first ? -1 : second ? 1 : bySymbol(a, b);
      });
    }),
  );

  return (
    <section className="panel" aria-labelledby="directory-heading">
      <header className="panel-header">
        <div className="panel-title">
          <h2 id="directory-heading">{title}</h2>
          <span className="data-label">USD</span>
        </div>
        {children}
      </header>
      <div className="directory-tools">
        <label className="field">
          <span>Search</span>
          <input
            ref={searchField}
            type="search"
            value={search}
            placeholder="Company or ticker"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Sort by</span>
          <SelectControl
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
          >
            {Object.entries(sorts).map(([value, [, , label]]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectControl>
        </label>
      </div>
      {ordered.length ? (
        <StockTable
          viewKey={`${sort}:${term}`}
          stocks={ordered}
          streamId={streamId}
          sortColumn={column}
          sortDirection={heldOrder ? "other" : direction}
          onFocus={() => {
            if (!heldOrder && (column === "price" || column === "change")) {
              setHeldOrder(ordered.map(({ stock }) => stock.symbol));
            }
          }}
          onBlur={() => setHeldOrder(undefined)}
          {...(onRemove ? { onRemove } : {})}
        />
      ) : (
        <EmptyState
          title={
            term ? "No stocks match your search" : "No stocks are available"
          }
        >
          {term && (
            <button
              className="button"
              type="button"
              onClick={() => {
                setSearch("");
                searchField.current?.focus();
              }}
            >
              Clear search
            </button>
          )}
        </EmptyState>
      )}
      <p className="directory-count small-label" role="status">
        {ordered.length} {ordered.length === 1 ? "stock" : "stocks"} shown
        {heldOrder && " · Sort order held while the table has focus"}
      </p>
    </section>
  );
}
