import type { Quote } from "@marketpulse/shared";
import { create } from "zustand";

export type ConnectionStatus =
  "idle" | "connecting" | "live" | "reconnecting" | "paused" | "unavailable";
export type QuoteFrameType = "snapshot" | "price_update";

export interface QuoteRevision {
  quote: Quote;
  type: QuoteFrameType;
}

interface LiveQuote extends QuoteRevision {
  revisions: QuoteRevision[];
  movement?: "up" | "down";
}

export interface MarketState {
  streamId: string | undefined;
  status: ConnectionStatus;
  bySymbol: Record<string, LiveQuote | undefined>;
  setStatus(status: ConnectionStatus): void;
  receive(type: QuoteFrameType, streamId: string, quotes: Quote[]): void;
}

const revisionLimit = 32;

export function createMarketStore() {
  return create<MarketState>((set) => ({
    streamId: undefined,
    status: "idle",
    bySymbol: {},
    setStatus: (status) =>
      set((state) => (state.status === status ? state : { status })),
    receive: (type, streamId, quotes) =>
      set((state) => {
        const newStream = streamId !== state.streamId;
        if (newStream && type !== "snapshot") return state;

        let bySymbol = newStream ? {} : state.bySymbol;
        for (const quote of quotes) {
          const previous = bySymbol[quote.symbol];
          if (
            previous &&
            (previous.quote.sequence >= quote.sequence ||
              previous.quote.asOfMs > quote.asOfMs)
          )
            continue;
          const revision = { quote, type };
          const movement =
            type === "price_update" &&
            previous &&
            previous.quote.sequence + 1 === quote.sequence &&
            previous.quote.priceCents !== quote.priceCents
              ? previous.quote.priceCents < quote.priceCents
                ? "up"
                : "down"
              : undefined;
          if (bySymbol === state.bySymbol) bySymbol = { ...bySymbol };
          bySymbol[quote.symbol] = {
            ...revision,
            revisions: [
              ...(previous?.revisions ?? []).slice(1 - revisionLimit),
              revision,
            ],
            ...(movement ? { movement } : {}),
          };
        }
        return !newStream && bySymbol === state.bySymbol
          ? state
          : { streamId, bySymbol };
      }),
  }));
}

export const useMarketStore = createMarketStore();

export function selectQuote(
  state: MarketState,
  symbol: string,
  restQuote: Quote | undefined,
  restStreamId: string | undefined,
): Quote | undefined {
  const live = state.bySymbol[symbol]?.quote;
  if (state.streamId !== undefined && restStreamId !== state.streamId)
    return live;
  return live && (!restQuote || live.sequence > restQuote.sequence)
    ? live
    : restQuote;
}
