import { SimulatedMarket } from "../providers/simulated-market.js";

export const streamId = "94040cef-e9d1-4ff8-b6e6-ec7431045cf8";

export function marketFixture(start = Date.UTC(2026, 1, 1, 23, 59, 58)) {
  let now = start;
  let tick: (() => void) | undefined;
  const provider = new SimulatedMarket({
    streamId,
    seed: 42,
    now: () => now,
    schedule: (callback) => {
      tick = callback;
      return () => {
        tick = undefined;
      };
    },
  });
  return {
    provider,
    advance(ms = 2_000) {
      now += ms;
      tick?.();
    },
  };
}
