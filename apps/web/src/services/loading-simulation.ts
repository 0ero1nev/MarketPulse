const demoRanges = {
  splash: [800, 1200],
  stocks: [600, 1000],
  stock: [400, 800],
  history: [300, 600],
  portfolio: [500, 800],
  transaction: [300, 500],
  socket: [500, 1000],
} as const;

type Operation = keyof typeof demoRanges;

export function simulatedDuration(
  operation: Operation,
  mode: string | undefined = import.meta.env.VITE_LOADING_MODE,
  random = import.meta.env.VITE_LOADING_FIXED === "1" ? 0.5 : Math.random(),
) {
  if (mode !== "demo" && mode !== "slow") return 0;
  const [min, max] = mode === "demo" ? demoRanges[operation] : [1500, 3000];
  return Math.round(min + (max - min) * random);
}

export function minimumSplashDuration() {
  const configured = import.meta.env.VITE_MIN_SPLASH_MS;
  const duration = Number(configured);
  return configured?.trim() &&
    Number.isFinite(duration) &&
    duration >= 0 &&
    duration <= 3000
    ? duration
    : simulatedDuration("splash");
}

export function waitForDelay(duration: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, duration);

    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }

    signal.addEventListener("abort", cancel, { once: true });
  });
}

// Callers can keep their normal path synchronous up to the real work.
export function simulateLoading(operation: Operation, signal: AbortSignal) {
  const duration = simulatedDuration(operation);
  if (duration) return waitForDelay(duration, signal);
  signal.throwIfAborted();
}
