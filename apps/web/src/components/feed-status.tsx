import { Pause, Play, RotateCw } from "lucide-react";

import { Spinner } from "./feedback";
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
  const hasPrices = useMarketStore((state) => state.streamId !== undefined);
  const paused = status === "paused";
  const unavailable = status === "unavailable";
  const connecting =
    status === "connecting" || status === "idle" || status === "reconnecting";
  const stale =
    status === "reconnecting" ||
    unavailable ||
    paused ||
    (connecting && hasPrices);
  const action = unavailable
    ? { label: "Retry live updates", Icon: RotateCw }
    : paused
      ? { label: "Resume live updates", Icon: Play }
      : { label: "Pause live updates", Icon: Pause };

  function changeConnection() {
    if (unavailable) marketSocket.stop();
    if (paused || unavailable) marketSocket.start();
    else marketSocket.stop("paused");
  }

  return (
    <div className="feed-status">
      <div className="feed-info">
        <span className="connection-label" data-status={status} role="status">
          <span className="connection-state">
            {connecting && <Spinner />}
            {labels[status]}
          </span>
          {stale && (
            <>
              {" "}
              <span className="feed-stale">Prices may be stale</span>
            </>
          )}
        </span>
        <span className="feed-label">Simulated data</span>
      </div>
      <button
        className="feed-toggle"
        type="button"
        aria-label={action.label}
        title={action.label}
        onClick={changeConnection}
      >
        <action.Icon aria-hidden="true" />
      </button>
    </div>
  );
}
