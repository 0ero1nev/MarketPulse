import type { StockWithQuote } from "@marketpulse/shared";
import { useRef, useState, type ReactNode } from "react";
import { StatusPanel } from "../../components/status-panel";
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
const comparators: Record<
  SortColumn,
  (a: StockWithQuote, b: StockWithQuote) => number
> = {
  symbol: (a, b) => stockOrder.compare(a.stock.symbol, b.stock.symbol),
  name: (a, b) => stockOrder.compare(a.stock.name, b.stock.name),
  price: (a, b) => a.quote.priceCents - b.quote.priceCents,
  change: (a, b) => relativeChange(a.quote) - relativeChange(b.quote),
};

export function StockDirectory({
  stocks,
  children,
  title = "Stock directory",
}: {
  stocks: StockWithQuote[];
  children?: ReactNode;
  title?: string;
}) {
  const searchField = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("ticker");
  const [column, direction] = sorts[sort];
  const term = search.trim().toLowerCase();
  const matching = stocks.filter(
    ({ stock }) =>
      stock.symbol.toLowerCase().includes(term) ||
      stock.name.toLowerCase().includes(term),
  );
  const ordered = matching.sort(
    (a, b) =>
      comparators[column](a, b) * (direction === "ascending" ? 1 : -1) ||
      comparators.symbol(a, b),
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
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
          >
            {Object.entries(sorts).map(([value, [, , label]]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {ordered.length ? (
        <StockTable
          stocks={ordered}
          sortColumn={column}
          sortDirection={direction}
        />
      ) : (
        <StatusPanel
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
        </StatusPanel>
      )}
      <p className="directory-count small-label" role="status">
        {ordered.length} {ordered.length === 1 ? "stock" : "stocks"} shown
      </p>
    </section>
  );
}
