import { Skeleton } from "../../components/feedback";
import { TradeLinksSkeleton } from "../portfolio/components/trade-links";

export function MarketBreadthSkeleton() {
  return (
    <section className="breadth">
      <h2 className="small-label">Market breadth</h2>
      <dl>
        {["Advancing", "Declining", "Unchanged"].map((label) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <Skeleton width="1.8rem" />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function StockListSkeleton({
  rows = 12,
  watchlist = false,
}: {
  rows?: number;
  watchlist?: boolean;
}) {
  return (
    <section className="panel directory-skeleton">
      <header className="panel-header">
        <div className="panel-title">
          <h2>{watchlist ? "Saved stocks" : "Stock directory"}</h2>
          <span className="data-label">USD</span>
        </div>
        {!watchlist && (
          <Skeleton className="skeleton-control directory-refresh" />
        )}
      </header>
      <div className="directory-tools">
        {["Search", "Sort by"].map((label) => (
          <div className="field" key={label}>
            <span>{label}</span>
            <Skeleton className="skeleton-control" />
          </div>
        ))}
      </div>
      {rows > 8 && (
        <p className="stock-render-count small-label">
          <Skeleton width="11rem" />
        </p>
      )}
      <div
        className={`market-table-scroll${rows > 8 ? " market-table-windowed" : ""}`}
      >
        <table className="market-table">
          <thead>
            <tr>
              <th>Stock</th>
              <th>Price</th>
              <th>Change</th>
              <th scope="col" className="trade-column">
                Trade
              </th>
              <th className="star-column">★</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: Math.min(rows, 8) }, (_, index) => (
              <tr key={index}>
                <th scope="row">
                  <span className="stock-link skeleton-stock">
                    <Skeleton width="2.5rem" />
                    <Skeleton width="min(100%, 6rem)" />
                  </span>
                </th>
                <td>
                  <Skeleton width="min(100%, 4rem)" />
                </td>
                <td>
                  <Skeleton width="min(100%, 3rem)" />
                </td>
                <td className="trade-column">
                  <TradeLinksSkeleton />
                </td>
                <td className="star-column">
                  <Skeleton width="2.75rem" className="skeleton-control" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="directory-count small-label">
        <Skeleton width="6rem" />
      </p>
    </section>
  );
}

export function WatchlistSkeleton({ rows }: { rows: number }) {
  return <StockListSkeleton rows={rows} watchlist />;
}
