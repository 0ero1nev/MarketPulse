import { ranges } from "@marketpulse/shared";
import { Skeleton } from "../../components/feedback";
import { TradeLinksSkeleton } from "../portfolio/components/trade-links";
import { ChartSkeleton } from "./chart-skeleton";

export function StockDetailSkeleton() {
  return (
    <>
      <div className="page-heading stock-heading stock-heading-skeleton">
        <div>
          <p className="small-label">
            <Skeleton width="7rem" />
          </p>
          <h1>
            <Skeleton width="min(7ch, 100%)" />
          </h1>
          <p className="detail-quote numeric">
            <Skeleton width="5ch" />
          </p>
          <p className="numeric">
            <Skeleton width="12ch" />
          </p>
          <TradeLinksSkeleton />
        </div>
        <Skeleton width="2.75rem" className="skeleton-control" />
      </div>
      <div className="detail-layout">
        <section className="panel history-panel">
          <header className="panel-header">
            <h2>Price history</h2>
            <div className="range-group">
              {ranges.map((range) => (
                <Skeleton
                  key={range}
                  className="range-button skeleton-control"
                />
              ))}
            </div>
          </header>
          <div className="chart">
            <div className="chart-caption">
              <Skeleton width="9rem" />
            </div>
            <div className="plot-frame chart-plot">
              <ChartSkeleton />
            </div>
            <div className="chart-footer">
              <Skeleton width="min(100%, 16rem)" />
            </div>
          </div>
        </section>
        <section className="panel stock-info">
          <header className="panel-header">
            <h2>Stock information</h2>
          </header>
          <dl className="info-list">
            {[
              "Symbol",
              "Exchange",
              "Sector",
              "Previous close",
              "Quote time",
            ].map((label) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <Skeleton width="4rem" />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
