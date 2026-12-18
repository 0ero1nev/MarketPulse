import { afterEach, expect, it, vi } from "vitest";
import {
  minimumSplashDuration,
  simulatedDuration,
  simulateLoading,
} from "./loading-simulation";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("selects the operation's demo budget or the shared slow budget", () => {
  expect(simulatedDuration("splash", "demo", 0)).toBe(800);
  expect(simulatedDuration("stocks", "demo", 1)).toBe(1000);
  expect(simulatedDuration("history", "demo", 0.5)).toBe(450);
  expect(simulatedDuration("transaction", "slow", 0)).toBe(1500);
  expect(simulatedDuration("socket", "slow", 1)).toBe(3000);
  expect(simulatedDuration("portfolio", "invalid", 1)).toBe(0);
});

it("adds no timer in normal mode and supports a separate splash override", () => {
  vi.useFakeTimers();
  vi.stubEnv("VITE_LOADING_MODE", "normal");
  vi.stubEnv("VITE_MIN_SPLASH_MS", "950");
  expect(minimumSplashDuration()).toBe(950);
  expect(
    simulateLoading("stocks", new AbortController().signal),
  ).toBeUndefined();
  expect(vi.getTimerCount()).toBe(0);
});

it("clears canceled timers and resolves deterministic waits at the midpoint", async () => {
  vi.useFakeTimers();
  vi.stubEnv("VITE_LOADING_MODE", "demo");
  vi.stubEnv("VITE_LOADING_FIXED", "1");
  const controller = new AbortController();
  const canceled = expect(
    simulateLoading("history", controller.signal),
  ).rejects.toMatchObject({ name: "AbortError" });
  controller.abort();
  await canceled;
  expect(vi.getTimerCount()).toBe(0);
  expect(() => simulateLoading("history", controller.signal)).toThrow();
  const done = vi.fn();
  void simulateLoading("history", new AbortController().signal)?.then(done);
  await vi.advanceTimersByTimeAsync(449);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(done).toHaveBeenCalledOnce();
});
