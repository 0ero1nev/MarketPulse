import type { StockWithQuote } from "@marketpulse/shared";
import { useState } from "react";
import { SelectControl } from "../../../components/select-control";
import { Link } from "react-router";
import { EmptyState } from "../../../components/feedback";
import {
  averageLabel,
  money,
  percentage,
  percentageUnits,
  pnlTone,
  quantityLabel,
} from "../domain/format";
import { cent } from "../domain/ledger";
import type { valuePortfolio } from "../domain/valuation";
import { TradeLinks } from "./trade-links";

type Valuation = ReturnType<typeof valuePortfolio>;

export function PortfolioSummary({
  value,
  cash,
}: {
  value: Valuation;
  cash: bigint;
}) {
  const metrics = [
    { label: "Available cash", text: money(cash) },
    {
      label: "Account value",
      text: money(value.total === undefined ? undefined : value.total + cash),
    },
    { label: "Market value", text: money(value.total) },
    { label: "Remaining cost basis", text: money(value.basis) },
    {
      label: "Unrealized P&L",
      text: money(value.unrealized, true),
      tone: pnlTone(value.unrealized),
    },
    {
      label: "Unrealized return",
      text: percentage(value.unrealized, value.basis, true),
      tone: pnlTone(value.unrealized),
    },
    {
      label: "Realized P&L",
      text: money(value.realized, true),
      tone: pnlTone(value.realized),
    },
    {
      label: "Daily P&L (UTC)",
      text: money(value.daily, true),
      tone: pnlTone(value.daily),
    },
  ];

  return (
    <section aria-label="Portfolio summary">
      <dl className="portfolio-metrics">
        {metrics.map(({ label, text, tone }) => (
          <div key={label} className="panel">
            <dt>{label}</dt>
            <dd className={`numeric ${tone ?? ""}`}>{text}</dd>
          </div>
        ))}
      </dl>
      {value.total === undefined && (
        <p className="inline-message" role="status">
          Some current prices are unavailable. Market totals will appear when
          every holding has a quote.
        </p>
      )}
    </section>
  );
}

const holdingSorts = {
  symbol: "Stock symbol",
  value: "Market value",
  pnl: "Unrealized P&L",
  return: "Unrealized return",
} as const;
type Sort = keyof typeof holdingSorts;

export function PortfolioHoldings({
  value,
  universe,
}: {
  value: Valuation;
  universe: StockWithQuote[];
}) {
  const [sort, setSort] = useState<Sort>("value");
  const names = new Map(
    universe.map(({ stock }) => [stock.symbol, stock.name]),
  );
  const total = value.total;
  const holdings = [...value.holdings].sort((a, b) => {
    const symbolOrder = a.symbol.localeCompare(b.symbol);
    if (sort === "symbol") return symbolOrder;
    const left = sort === "value" ? a.marketValue : a.unrealized;
    const right = sort === "value" ? b.marketValue : b.unrealized;
    if (left === undefined || right === undefined) {
      return left === right ? symbolOrder : left === undefined ? 1 : -1;
    }
    const difference =
      sort === "return" ? left * b.basis - right * a.basis : left - right;
    return difference === 0n ? symbolOrder : difference > 0n ? -1 : 1;
  });

  return (
    <>
      <section className="panel" aria-labelledby="portfolio-allocation-heading">
        <header className="panel-header">
          <h2 id="portfolio-allocation-heading">Stock allocation</h2>
        </header>
        {total !== undefined && total > 0n ? (
          <ul className="portfolio-allocation">
            {holdings.map(({ symbol, marketValue }) => (
              <li key={symbol}>
                <label className="allocation-row">
                  <span>{symbol}</span>
                  <progress
                    value={Number(percentageUnits(marketValue ?? 0n, total))}
                    max={10_000}
                  />
                  <span className="numeric">
                    {percentage(marketValue, value.total)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={
              holdings.length
                ? "Allocation is waiting for prices"
                : "No assets to allocate"
            }
          />
        )}
      </section>

      <section className="panel" aria-labelledby="portfolio-holdings-heading">
        <header className="panel-header holdings-header">
          <h2 id="portfolio-holdings-heading">Holdings</h2>
          {!!holdings.length && (
            <label className="field portfolio-sort">
              <span>Sort holdings</span>
              <SelectControl
                value={sort}
                onChange={(event) => setSort(event.target.value as Sort)}
              >
                {Object.entries(holdingSorts).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </SelectControl>
            </label>
          )}
        </header>
        {holdings.length ? (
          <div
            className="portfolio-table-scroll"
            role="region"
            aria-label="Holdings table scroll area"
            tabIndex={0}
          >
            <table className="portfolio-table holdings-table">
              <caption className="sr-only">
                Current stock holdings in US dollars
              </caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    aria-sort={sort === "symbol" ? "ascending" : undefined}
                  >
                    Stock
                  </th>
                  <th scope="col">Shares</th>
                  <th scope="col" className="trade-column">
                    Trade
                  </th>
                  <th scope="col">Average cost</th>
                  <th scope="col">Current price</th>
                  <th
                    scope="col"
                    aria-sort={sort === "value" ? "descending" : undefined}
                  >
                    Market value
                  </th>
                  <th scope="col">Cost basis</th>
                  <th
                    scope="col"
                    aria-sort={sort === "pnl" ? "descending" : undefined}
                  >
                    Unrealized P&L
                  </th>
                  <th
                    scope="col"
                    aria-sort={sort === "return" ? "descending" : undefined}
                  >
                    Return
                  </th>
                  <th scope="col">Allocation</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((holding) => {
                  const {
                    symbol,
                    shares,
                    basis,
                    quote,
                    marketValue,
                    unrealized,
                  } = holding;
                  return (
                    <tr key={symbol}>
                      <th scope="row" aria-labelledby={`holding-${symbol}`}>
                        <Link
                          className="portfolio-stock-link"
                          id={`holding-${symbol}`}
                          to={`/stocks/${encodeURIComponent(symbol)}`}
                        >
                          {symbol}{" "}
                          <span className="company">
                            {names.get(symbol) ?? symbol}
                          </span>
                        </Link>
                      </th>
                      <td>{quantityLabel(shares)}</td>
                      <td>
                        <TradeLinks symbol={symbol} />
                      </td>
                      <td>{averageLabel(basis, shares)}</td>
                      <td>
                        {money(
                          quote ? BigInt(quote.priceCents) * cent : undefined,
                        )}
                      </td>
                      <td>{money(marketValue)}</td>
                      <td>{money(basis)}</td>
                      <td className={pnlTone(unrealized)}>
                        {money(unrealized, true)}
                      </td>
                      <td className={pnlTone(unrealized)}>
                        {percentage(unrealized, basis, true)}
                      </td>
                      <td>{percentage(marketValue, value.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No open positions">
            <p>Record a purchase to start tracking a holding.</p>
          </EmptyState>
        )}
      </section>
    </>
  );
}
