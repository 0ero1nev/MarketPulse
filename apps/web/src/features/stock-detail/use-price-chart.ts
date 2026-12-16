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

interface Inspection {
  candles: Candle[];
  time: number;
}

export const isIntraday = (range: Range) =>
  rangeSettings[range].bucketSeconds < 86_400;

export function usePriceChart(
  candles: Candle[] | undefined,
  range: Range,
  onInspect: (point: Inspection | undefined) => void,
) {
  const host = useRef<HTMLDivElement>(null);
  const chartState = useRef<{
    chart: IChartApi;
    series: ISeriesApi<"Line">;
  } | null>(null);
  const plottedCandles = useRef<Candle[] | undefined>(undefined);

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
        attributionLogo: true,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: border } },
      timeScale: { borderColor: border, rightOffset: 2 },
      rightPriceScale: { borderColor: border },
      crosshair: { vertLine: { color: accent }, horzLine: { color: accent } },
      handleScroll: { vertTouchDrag: false, mouseWheel: false },
      handleScale: { mouseWheel: false },
      localization: { priceFormatter: usd },
    });
    const series = chart.addSeries(LineSeries, {
      color: accent,
      lineWidth: 3,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    chartState.current = { chart, series };

    function inspect(event: MouseEventParams) {
      const data = plottedCandles.current;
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
    plottedCandles.current = candles;
    handle.chart.clearCrosshairPosition();
    handle.chart.applyOptions({
      timeScale: { timeVisible: intraday },
      localization: {
        timeFormatter: (time: Time) =>
          typeof time === "number"
            ? dateLabel(time * 1_000, intraday)
            : String(time),
      },
    });
    handle.series.setData(
      candles?.map((candle) => ({
        time: candle.time as UTCTimestamp,
        value: candle.closeCents / 100,
      })) ?? [],
    );
    if (candles?.length) handle.chart.timeScale().fitContent();
  }, [candles, range]);

  function showPoint(candle: Candle) {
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
