import { PageLoader, Skeleton } from "../../../components/feedback";

const holdingColumns = [
  "Stock",
  "Shares",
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

export function PortfolioOverviewSkeleton({ rows }: { rows: number }) {
  return (
    <>
      <div className="portfolio-metrics">
        {[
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
                <Skeleton width="5.5rem" />
              </dd>
            </dl>
          </div>
        ))}
      </div>
      <section className="panel">
        <header className="panel-header">
          <h2>Asset allocation</h2>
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
      <table className="portfolio-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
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
          Record past trades and value your holdings using simulated quotes.
        </p>
      </div>
      <PageLoader label="Opening portfolio…">
        <div className="portfolio-stack">
          <PortfolioOverviewSkeleton rows={2} />
          <HoldingsTableSkeleton rows={2} />
          <TransactionHistorySkeleton />
        </div>
      </PageLoader>
    </>
  );
}
