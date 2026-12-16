import { rangeSettings, type Candle, type Range } from "@marketpulse/shared";

const minute = rangeSettings["1D"].bucketSeconds;
const quarterHour = rangeSettings["1W"].bucketSeconds;
const hour = rangeSettings["1M"].bucketSeconds;
export const day = rangeSettings["1Y"].bucketSeconds;
const week = rangeSettings.ALL.bucketSeconds;

export const bucketStart = (time: number, interval: number) =>
  Math.floor(time / interval) * interval;

function merge(target: Candle, incoming: Candle) {
  target.highCents = Math.max(target.highCents, incoming.highCents);
  target.lowCents = Math.min(target.lowCents, incoming.lowCents);
  target.closeCents = incoming.closeCents;
  target.volume += incoming.volume;
}

export class CandleHistory {
  private readonly series = [
    {
      interval: minute,
      lookback: rangeSettings["1D"].lookbackSeconds,
      candles: [] as Candle[],
    },
    {
      interval: quarterHour,
      lookback: rangeSettings["1W"].lookbackSeconds,
      candles: [] as Candle[],
    },
    {
      interval: hour,
      lookback: rangeSettings["1M"].lookbackSeconds,
      candles: [] as Candle[],
    },
    {
      interval: day,
      lookback: rangeSettings.ALL.lookbackSeconds,
      candles: [] as Candle[],
    },
  ];

  // Always seed a full leading UTC-week bucket for ALL. Lower resolutions
  // begin at day boundaries so every higher-resolution rollup has complete inputs.
  static seedPeriods(now: number) {
    const today = bucketStart(now, day);
    const periods = [
      {
        from: bucketStart(now - rangeSettings.ALL.lookbackSeconds, week),
        until: today - 31 * day,
        interval: day,
      },
      { from: today - 31 * day, until: today - 8 * day, interval: hour },
      { from: today - 8 * day, until: today - 2 * day, interval: quarterHour },
      {
        from: today - 2 * day,
        until: bucketStart(now, minute) + minute,
        interval: minute,
      },
    ];
    return periods.map(({ from, until, interval }) => ({
      from: Math.max(0, from),
      until: Math.max(0, until),
      interval,
    }));
  }

  append(incoming: Candle, interval: number) {
    for (const series of this.series) {
      if (series.interval < interval) continue;
      const time = bucketStart(incoming.time, series.interval);
      const tail = series.candles.at(-1);
      if (tail?.time === time) {
        merge(tail, incoming);
        continue;
      }

      series.candles.push({ ...incoming, time });
      const retentionInterval =
        series.interval === day ? week : series.interval;
      const first = bucketStart(
        incoming.time - series.lookback,
        retentionInterval,
      );
      const expired = series.candles.findIndex(
        (candle) => candle.time >= first,
      );
      if (expired > 0) series.candles.splice(0, expired);
    }
  }

  read(range: Range, now: number): Candle[] {
    const { bucketSeconds, lookbackSeconds } = rangeSettings[range];
    const sourceInterval = Math.min(bucketSeconds, day);
    const first = bucketStart(now - lookbackSeconds, bucketSeconds);
    const source = this.series.find(
      ({ interval }) => interval === sourceInterval,
    );
    if (!source) throw new Error("Missing candle resolution");

    const result: Candle[] = [];
    for (const candle of source.candles) {
      if (candle.time < first) continue;
      const time = bucketStart(candle.time, bucketSeconds);
      const tail = result.at(-1);
      if (tail?.time === time) merge(tail, candle);
      else result.push({ ...candle, time });
    }
    return result;
  }
}
