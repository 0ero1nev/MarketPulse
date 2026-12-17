import { marketSocket } from "../services/websocket/market-socket";
import { useMarketStore, type ConnectionStatus } from "../stores/market-store";

const labels: Record<ConnectionStatus, string> = {
  idle: "Connecting",
  connecting: "Connecting",
  live: "Live connection",
  reconnecting: "Reconnecting · last known prices",
  paused: "Live updates paused",
  unavailable: "Live feed unavailable",
};

export function FeedStatus() {
  const status = useMarketStore((state) => state.status);
  return (
    <div className="feed-status">
      <div className="feed-info">
        <span className="feed-label">Simulated market data</span>
        <span className="connection-label" data-status={status} role="status">
          {labels[status]}
        </span>
      </div>
      <button
        className="feed-toggle"
        type="button"
        aria-label={
          status === "paused" ? "Resume live updates" : "Pause live updates"
        }
        onClick={() => {
          if (status === "paused") marketSocket.start();
          else marketSocket.stop("paused");
        }}
      >
        {status === "paused" ? "Resume" : "Pause"}
        <span className="feed-live-word"> live</span>
      </button>
    </div>
  );
}
