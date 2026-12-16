import type { Stock } from "@marketpulse/shared";

type Listing = [
  symbol: string,
  name: string,
  exchange: string,
  sector: string,
  anchorCents: number,
];

const listings: Listing[] = [
  ["AAPL", "Apple", "NASDAQ", "Technology", 23_750],
  ["AMZN", "Amazon", "NASDAQ", "Consumer Discretionary", 21_430],
  ["AVGO", "Broadcom", "NASDAQ", "Technology", 23_380],
  ["BRK.B", "Berkshire Hathaway", "NYSE", "Financials", 48_380],
  ["COST", "Costco Wholesale", "NASDAQ", "Consumer Staples", 94_750],
  ["GOOGL", "Alphabet", "NASDAQ", "Communication Services", 17_680],
  ["JPM", "JPMorgan Chase", "NYSE", "Financials", 24_720],
  ["META", "Meta Platforms", "NASDAQ", "Communication Services", 61_520],
  ["MSFT", "Microsoft", "NASDAQ", "Technology", 42_680],
  ["NVDA", "NVIDIA", "NASDAQ", "Technology", 13_490],
  ["TSLA", "Tesla", "NASDAQ", "Consumer Discretionary", 28_980],
  ["XOM", "Exxon Mobil", "NYSE", "Energy", 11_210],
];

export const universe = listings.map(
  ([symbol, name, exchange, sector, anchorCents]) => {
    const stock: Stock = { symbol, name, exchange, sector, currency: "USD" };
    return { stock, anchorCents };
  },
);
