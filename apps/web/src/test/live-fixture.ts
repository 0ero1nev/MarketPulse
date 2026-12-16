import type { Quote, StockWithQuote } from "@marketpulse/shared";

export const firstStream = "94040cef-e9d1-4ff8-b6e6-ec7431045cf8";
export const secondStream = "5f8231f3-28a0-4f68-b8d9-2692de50a3dd";
export const minute = Date.UTC(2026, 1, 2, 15);

export function quote(
  symbol: string,
  sequence: number,
  priceCents = 12345,
  asOfMs = minute + sequence * 1_000,
): Quote {
  return { symbol, priceCents, previousCloseCents: 12000, sequence, asOfMs };
}

export function listing(
  symbol: string,
  name: string,
  priceCents: number,
): StockWithQuote {
  return {
    stock: {
      symbol,
      name,
      exchange: "NASDAQ",
      sector: "Technology",
      currency: "USD",
    },
    quote: quote(symbol, 1, priceCents),
  };
}
