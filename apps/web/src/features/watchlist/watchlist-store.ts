import { symbolSchema } from "@marketpulse/shared";
import { create } from "zustand";

export const watchlistStorageKey = "marketpulse.watchlist.v1";

interface WatchlistState {
  symbols: string[];
  toggle(symbol: string): void;
}

function readSymbols(): string[] {
  try {
    const decoded: unknown = JSON.parse(
      localStorage.getItem(watchlistStorageKey) ?? "[]",
    );
    if (!Array.isArray(decoded)) return [];
    const symbols = new Set<string>();
    for (const candidate of decoded) {
      const symbol = symbolSchema.safeParse(candidate);
      if (symbol.success) symbols.add(symbol.data);
    }
    return [...symbols];
  } catch {
    return [];
  }
}

export function createWatchlistStore() {
  return create<WatchlistState>((set) => ({
    symbols: readSymbols(),
    toggle(symbol) {
      if (!symbolSchema.safeParse(symbol).success) return;
      set(({ symbols }) => {
        const next = symbols.includes(symbol)
          ? symbols.filter((saved) => saved !== symbol)
          : [...symbols, symbol];
        try {
          localStorage.setItem(watchlistStorageKey, JSON.stringify(next));
        } catch {
          // The session remains usable when browser storage is unavailable.
        }
        return { symbols: next };
      });
    },
  }));
}

export const useWatchlist = createWatchlistStore();
