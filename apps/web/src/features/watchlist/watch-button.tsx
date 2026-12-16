import { useWatchlist } from "./watchlist-store";

export function WatchButton({
  symbol,
  onRemove,
}: {
  symbol: string;
  onRemove?: () => void;
}) {
  const watched = useWatchlist((state) => state.symbols.includes(symbol));
  const toggle = useWatchlist((state) => state.toggle);
  return (
    <button
      className="watch-button"
      type="button"
      aria-pressed={watched}
      aria-label={`Watch ${symbol}`}
      title={
        watched
          ? `Remove ${symbol} from watchlist`
          : `Add ${symbol} to watchlist`
      }
      onClick={() => {
        if (watched) onRemove?.();
        toggle(symbol);
      }}
    >
      <span aria-hidden="true">{watched ? "★" : "☆"}</span>
    </button>
  );
}
