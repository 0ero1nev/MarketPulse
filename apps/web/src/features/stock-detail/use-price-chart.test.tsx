// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { Candle } from "@marketpulse/shared";
import { afterEach, expect, it, vi } from "vitest";
import { usePriceChart } from "./use-price-chart";

const api = vi.hoisted(() => {
  const series = { setData: vi.fn(), update: vi.fn() };
  const scale = { fitContent: vi.fn(), getVisibleRange: vi.fn(() => null) };
  return {
    series,
    scale,
    chart: {
      addSeries: vi.fn(() => series),
      applyOptions: vi.fn(),
      clearCrosshairPosition: vi.fn(),
      timeScale: vi.fn(() => scale),
      subscribeCrosshairMove: vi.fn(),
      unsubscribeCrosshairMove: vi.fn(),
      remove: vi.fn(),
    },
  };
});

vi.mock("lightweight-charts", () => ({
  createChart: () => api.chart,
  ColorType: { Solid: "solid" },
  LineSeries: {},
}));

afterEach(cleanup);

it("updates the latest close in place and disposes the chart on unmount", () => {
  const onInspect = vi.fn();
  const candle = {
    time: 120,
    openCents: 100,
    highCents: 120,
    lowCents: 90,
    closeCents: 110,
    volume: 33,
  };
  const candles = [candle];

  function Plot({ tail }: { tail?: Candle }) {
    const { host } = usePriceChart(
      candles,
      tail,
      "1D",
      "AAPL:1D:stream",
      onInspect,
    );
    return <div ref={host} />;
  }

  const screen = render(<Plot />);
  expect(api.series.setData).toHaveBeenCalledOnce();
  expect(api.series.update).not.toHaveBeenCalled();
  screen.rerender(<Plot tail={{ ...candle, closeCents: 115 }} />);
  expect(api.series.update).toHaveBeenCalledExactlyOnceWith({
    time: 120,
    value: 1.15,
  });
  expect(api.series.setData).toHaveBeenCalledOnce();
  expect(api.scale.fitContent).toHaveBeenCalledOnce();
  screen.unmount();
  expect(api.chart.unsubscribeCrosshairMove).toHaveBeenCalledOnce();
  expect(api.chart.remove).toHaveBeenCalledOnce();
});
