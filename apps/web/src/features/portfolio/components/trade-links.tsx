import { Link } from "react-router";
import { Skeleton } from "../../../components/feedback";

const tradeSides = [
  { value: "buy", label: "Buy" },
  { value: "sell", label: "Sell" },
];

export function TradeLinks({ symbol }: { symbol: string }) {
  return (
    <div className="trade-links">
      {tradeSides.map(({ value, label }) => (
        <Link
          key={value}
          className="button trade-link"
          to={{
            pathname: "/portfolio",
            search: new URLSearchParams({ symbol, side: value }).toString(),
          }}
          aria-label={`${label} ${symbol}`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

export function TradeLinksSkeleton() {
  return (
    <div className="trade-links">
      {tradeSides.map(({ value }) => (
        <Skeleton
          key={value}
          width="2.75rem"
          className="trade-link skeleton-control"
        />
      ))}
    </div>
  );
}
