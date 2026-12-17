import { Skeleton } from "../../components/feedback";

export function ChartSkeleton({ label }: { label?: string }) {
  return (
    <>
      {label && (
        <p className="chart-loading-label" role="status">
          {label}
        </p>
      )}
      <div className="chart-skeleton-grid" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <div className="chart-skeleton-line" key={index}>
            <Skeleton width="2.2rem" height="0.55rem" />
          </div>
        ))}
        <div className="chart-skeleton-axis">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} width="2.5rem" height="0.55rem" />
          ))}
        </div>
      </div>
    </>
  );
}
