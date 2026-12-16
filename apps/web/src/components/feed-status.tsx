import { useMarketStore, type ConnectionStatus } from "../stores/market-store";

const labels: Record<ConnectionStatus, string> = {
  idle: "Connecting",
  connecting: "Connecting",
  live: "Live connection",
  reconnecting: "Reconnecting · last known prices",
  unavailable: "Live feed unavailable",
};

export function FeedStatus() {
  const status = useMarketStore((state) => state.status);
  return (
    <div className="feed-status">
      <span className="feed-label">Simulated market data</span>
      <span className="connection-label" data-status={status} role="status">
        {labels[status]}
      </span>
    </div>
  );
}
