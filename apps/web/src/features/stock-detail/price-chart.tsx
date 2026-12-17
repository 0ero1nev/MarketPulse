import type { Range } from "@marketpulse/shared";
import {
  useCallback,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Skeleton } from "../../components/feedback";
import { ChartSkeleton } from "./chart-skeleton";
import { dateLabel, price } from "../../utils/market-format";
import { isIntraday, usePriceChart, type ClosePoint } from "./use-price-chart";

export function PriceChart<Point extends ClosePoint>({
  symbol,
  candles,
  tail,
  streamId,
  range,
  children,
  loadingLabel,
  feedback,
  readout,
  help = "Hover or use ← and → to inspect closing prices.",
  title,
}: {
  symbol: string;
  candles: Point[] | undefined;
  tail?: Point | undefined;
  streamId: string | undefined;
  range: Range;
  children?: ReactNode;
  loadingLabel?: string;
  feedback?: ReactNode;
  readout?: (point: Point) => string;
  help?: string;
  title?: string;
}) {
  const [inspection, setInspection] = useState<{
    candles: Point[];
    time: number;
  }>();
  const [announcement, setAnnouncement] = useState<{
    candles: Point[];
    text: string;
  }>();
  const inspect = useCallback((point: typeof inspection) => {
    setInspection((previous) =>
      previous?.time === point?.time && previous?.candles === point?.candles
        ? previous
        : point,
    );
  }, []);
  const { host, showPoint } = usePriceChart(
    candles,
    tail,
    range,
    `${symbol}:${range}:${streamId ?? ""}`,
    inspect,
  );
  const inspectedTime =
    inspection && inspection.candles === candles ? inspection.time : undefined;
  const inspectedIndex =
    candles?.findIndex((candle) => candle.time === inspectedTime) ?? -1;
  const lastIndex = (candles?.length ?? 0) - 1;
  const last = tail ?? candles?.at(-1);
  const current =
    inspectedIndex >= 0 && inspectedIndex < lastIndex
      ? candles?.[inspectedIndex]
      : last;

  function inspectKey(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || !candles?.length) return;
    const active = inspectedIndex < 0 ? candles.length - 1 : inspectedIndex;
    let position = active;
    switch (event.key) {
      case "ArrowLeft":
        position -= 1;
        break;
      case "ArrowRight":
        position += 1;
        break;
      case "Home":
        position = 0;
        break;
      case "End":
        position = candles.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const index = Math.min(lastIndex, Math.max(position, 0));
    const candle = index === lastIndex ? last : candles[index];
    if (candle) {
      setInspection({ candles, time: candle.time });
      showPoint(candle);
      setAnnouncement({
        candles,
        text: `${price(candle.closeCents)} on ${dateLabel(candle.time * 1_000, isIntraday(range))} UTC${readout ? `. ${readout(candle)}` : ""}`,
      });
    }
  }

  return (
    <figure
      className="chart"
      aria-label={title ?? `${symbol} price chart`}
      aria-describedby={current ? "chart-help chart-reading" : undefined}
      tabIndex={current ? 0 : undefined}
      onKeyDown={inspectKey}
    >
      <figcaption className="chart-caption">
        {current && (
          <p id="chart-reading" className="chart-reading numeric">
            <strong>{price(current.closeCents)}</strong>
            <span>
              <time dateTime={new Date(current.time * 1_000).toISOString()}>
                {dateLabel(current.time * 1_000, isIntraday(range))}
              </time>{" "}
              UTC
            </span>
            {readout && <span>{readout(current)}</span>}
          </p>
        )}
        {loadingLabel && <Skeleton width="9rem" />}
        {feedback}
      </figcaption>
      <span className="sr-only" role="status">
        {announcement?.candles === candles ? announcement?.text : undefined}
      </span>
      <div className="plot-frame">
        <div className="chart-plot" ref={host} inert={!current} />
        {loadingLabel ? (
          <div className="chart-overlay">
            <ChartSkeleton label={loadingLabel} />
          </div>
        ) : (
          children && <div className="chart-overlay">{children}</div>
        )}
      </div>
      {current ? (
        <div className="chart-footer">
          <p id="chart-help">{help}</p>
          <p>
            Charts by{" "}
            <a
              href="https://www.tradingview.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              TradingView
            </a>
          </p>
        </div>
      ) : (
        <div className="chart-footer" aria-hidden="true">
          {loadingLabel && <Skeleton width="min(100%, 16rem)" />}
        </div>
      )}
    </figure>
  );
}
