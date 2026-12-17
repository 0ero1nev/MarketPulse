import { rangeSettings, type Candle, type Range } from "@marketpulse/shared";
import {
  ColorType,
  LineSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import { dateLabel, usd } from "../../utils/market-format";

export type ClosePoint = Pick<Candle, "time" | "closeCents">;

interface Inspection<Point> {
  candles: Point[];
  time: number;
}

export const isIntraday = (range: Range) =>
  rangeSettings[range].bucketSeconds < 86_400;

export function usePriceChart<Point extends ClosePoint>(
  candles: Point[] | undefined,
  tail: ClosePoint | undefined,
  range: Range,
  datasetKey: string,
  onInspect: (point: Inspection<Point> | undefined) => void,
) {
  const host = useRef<HTMLDivElement>(null);
  const chartState = useRef<{
    chart: IChartApi;
    series: ISeriesApi<"Line">;
  } | null>(null);
  const plottedClose = useRef<number | undefined>(undefined);
  const plotted = useRef<{ candles: Point[]; key: string } | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!host.current) return;
    const styles = getComputedStyle(host.current);
    const token = (name: string) => styles.getPropertyValue(`--${name}`).trim();
    const border = token("color-divider");
    const accent = token("color-accent");
    const chart = createChart(host.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: token("color-surface") },
        textColor: token("color-muted"),
        fontFamily: token("font-mono"),
        attributionLogo: false,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: border } },
      timeScale: { borderColor: border, fixLeftEdge: true, fixRightEdge: true },
      rightPriceScale: { borderColor: border },
      crosshair: { vertLine: { color: accent }, horzLine: { color: accent } },
      handleScroll: { vertTouchDrag: false, mouseWheel: false },
      handleScale: { mouseWheel: false },
      localization: { priceFormatter: usd },
    });
    const series = chart.addSeries(LineSeries, {
      color: accent,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    chartState.current = { chart, series };

    function inspect(event: MouseEventParams) {
      const data = plotted.current?.candles;
      onInspect(
        data && typeof event.time === "number" && event.seriesData.has(series)
          ? { candles: data, time: event.time }
          : undefined,
      );
    }

    chart.subscribeCrosshairMove(inspect);
    return () => {
      chart.unsubscribeCrosshairMove(inspect);
      chartState.current = null;
      chart.remove();
    };
  }, [onInspect]);

  useEffect(() => {
    const handle = chartState.current;
    if (!handle) return;
    const intraday = isIntraday(range);
    const previous = plotted.current;
    const replace = previous?.key !== datasetKey;
    const scale = handle.chart.timeScale();
    const previousWindow = replace ? null : scale.getVisibleRange();
    plotted.current = candles ? { candles, key: datasetKey } : undefined;
    if (replace) handle.chart.clearCrosshairPosition();
    handle.chart.applyOptions({
      timeScale: { timeVisible: intraday },
      localization: {
        timeFormatter: (time: Time) =>
          typeof time === "number"
            ? dateLabel(time * 1_000, intraday)
            : String(time),
      },
    });
    plottedClose.current = undefined;
    handle.series.setData(
      candles?.map((candle) => ({
        time: candle.time as UTCTimestamp,
        value: candle.closeCents / 100,
      })) ?? [],
    );
    if (candles?.length && replace) scale.fitContent();
    else if (
      previousWindow &&
      previous &&
      Number(previousWindow.to) < (previous.candles.at(-1)?.time ?? 0)
    ) {
      scale.setVisibleRange(previousWindow);
    }
  }, [candles, range, datasetKey]);

  const projectedClose = tail?.closeCents;
  const last = candles?.at(-1);
  const lastTime = last?.time;
  const baseClose = last?.closeCents;
  useEffect(() => {
    const changed = projectedClose !== plottedClose.current;
    plottedClose.current = projectedClose;
    if (changed && lastTime !== undefined && baseClose !== undefined) {
      chartState.current?.series.update({
        time: lastTime as UTCTimestamp,
        value: (projectedClose ?? baseClose) / 100,
      });
    }
  }, [candles, datasetKey, lastTime, baseClose, projectedClose]);

  function showPoint(candle: ClosePoint) {
    const handle = chartState.current;
    if (handle)
      handle.chart.setCrosshairPosition(
        candle.closeCents / 100,
        candle.time as UTCTimestamp,
        handle.series,
      );
  }

  return { host, showPoint };
}
