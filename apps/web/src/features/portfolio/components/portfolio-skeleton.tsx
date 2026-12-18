import type { ReactNode } from "react";
import { PageLoader, Skeleton } from "../../../components/feedback";
import { money } from "../domain/format";
import { TradeLinksSkeleton } from "./trade-links";

const holdingColumns = [
  "Stock",
  "Shares",
  "Trade",
  "Average cost",
  "Current price",
  "Market value",
  "Cost basis",
  "Unrealized P&L",
  "Return",
  "Allocation",
];

const transactionColumns = [
  "Execution time (local)",
  "Stock",
  "Side",
  "Quantity",
  "Price (USD)",
  "Actions",
];

export function PortfolioOverviewSkeleton({
  rows,
  cash,
  children,
}: {
  rows: number;
  cash?: bigint;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="portfolio-metrics">
        {[
          "Available cash",
          "Account value",
          "Market value",
          "Remaining cost basis",
          "Unrealized P&L",
          "Unrealized return",
          "Realized P&L",
          "Daily P&L (UTC)",
        ].map((label) => (
          <div className="panel" key={label}>
            <dl>
              <dt>{label}</dt>
              <dd className="numeric">
                {label === "Available cash" && cash !== undefined ? (
                  money(cash)
                ) : (
                  <Skeleton width="5.5rem" />
                )}
              </dd>
            </dl>
          </div>
        ))}
      </div>
      {children}
      <section className="panel">
        <header className="panel-header">
          <h2>Stock allocation</h2>
        </header>
        <ul className="portfolio-allocation">
          {Array.from({ length: rows }, (_, index) => (
            <li className="allocation-row" key={index}>
              <Skeleton width="2rem" />
              <Skeleton height="0.75rem" />
              <Skeleton width="3rem" />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function PortfolioTableSkeleton({
  columns,
  rows,
}: {
  columns: string[];
  rows: number;
}) {
  return (
    <div className="portfolio-table-scroll">
      <table
        className={
          columns === holdingColumns
            ? "portfolio-table holdings-table"
            : "portfolio-table"
        }
      >
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                className={column === "Trade" ? "trade-column" : undefined}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, index) => (
            <tr key={index}>
              {columns.map((column) => (
                <td key={column}>
                  {column === "Stock" && columns === holdingColumns ? (
                    <span className="portfolio-stock-link skeleton-stock">
                      <Skeleton width="2.5rem" />
                      <Skeleton width="4.5rem" />
                    </span>
                  ) : column === "Trade" ? (
                    <TradeLinksSkeleton />
                  ) : column === "Actions" ? (
                    <div className="portfolio-actions">
                      <Skeleton width="3.3rem" className="skeleton-control" />
                      <Skeleton width="4rem" className="skeleton-control" />
                    </div>
                  ) : (
                    <Skeleton width="3.75rem" />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HoldingsTableSkeleton({ rows }: { rows: number }) {
  return (
    <section className="panel">
      <header className="panel-header holdings-header">
        <h2>Holdings</h2>
        <div className="field portfolio-sort">
          <span>Sort holdings</span>
          <Skeleton className="skeleton-control" />
        </div>
      </header>
      <PortfolioTableSkeleton columns={holdingColumns} rows={rows} />
    </section>
  );
}

export function TransactionHistorySkeleton() {
  return (
    <section className="panel">
      <header className="panel-header">
        <h2>Transaction history</h2>
        <Skeleton width="9rem" className="skeleton-control" />
      </header>
      <PortfolioTableSkeleton columns={transactionColumns} rows={2} />
    </section>
  );
}

export function PortfolioPageSkeleton() {
  return (
    <>
      <div className="page-heading">
        <h1>Portfolio</h1>
        <p>
          Practice buying and selling stocks with simulated cash and quotes.
        </p>
      </div>
      <PageLoader label="Opening portfolio…">
        <div className="portfolio-stack">
          <PortfolioOverviewSkeleton rows={3}>
            <section className="panel">
              <header className="panel-header">
                <h2>Simulated trade</h2>
              </header>
              <div className="portfolio-panel-body">
                <div className="portfolio-fields trade-fields">
                  {["Stock", "Side", "Quantity"].map((label) => (
                    <div className="field" key={label}>
                      <span>{label}</span>
                      <Skeleton className="skeleton-control" />
                    </div>
                  ))}
                </div>
                <dl className="trade-quote">
                  {["Price per share", "Estimated cost"].map((label) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <Skeleton width="4rem" />
                      </dd>
                    </div>
                  ))}
                </dl>
                <Skeleton width="15rem" />
                <div className="trade-actions">
                  <Skeleton width="10rem" className="skeleton-control" />
                </div>
              </div>
            </section>
          </PortfolioOverviewSkeleton>
          <HoldingsTableSkeleton rows={3} />
          <TransactionHistorySkeleton />
        </div>
      </PageLoader>
    </>
  );
}
