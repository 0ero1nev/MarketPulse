import { Pause, Play } from "lucide-react";

import { marketSocket } from "../services/websocket/market-socket";
import { useMarketStore, type ConnectionStatus } from "../stores/market-store";

const labels: Record<ConnectionStatus, string> = {
  idle: "Connecting",
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  paused: "Paused",
  unavailable: "Unavailable",
};

export function FeedStatus() {
  const status = useMarketStore((state) => state.status);
  const paused = status === "paused";
  const toggleLabel = paused ? "Resume live updates" : "Pause live updates";

  return (
    <div className="feed-status">
      <div className="feed-info">
        <span className="connection-label" data-status={status} role="status">
          {labels[status]}
          {status === "reconnecting" && (
            <span className="sr-only">, showing last known prices</span>
          )}
        </span>
        <span className="feed-label">Simulated data</span>
      </div>
      <button
        className="feed-toggle"
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={() => {
          if (paused) marketSocket.start();
          else marketSocket.stop("paused");
        }}
      >
        {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      </button>
    </div>
  );
}
