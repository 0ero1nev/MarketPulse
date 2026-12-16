import type { Quote } from "@marketpulse/shared";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const signedMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero",
});
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const utcTime = new Intl.DateTimeFormat("en-GB", {
  timeStyle: "medium",
  timeZone: "UTC",
});
const utcDay = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const utcDateTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export const price = (cents: number) => money.format(cents / 100);
export const usd = (amount: number) => money.format(amount);
export const priceChange = (quote: Quote) =>
  quote.priceCents - quote.previousCloseCents;
export const relativeChange = (quote: Quote) =>
  priceChange(quote) / quote.previousCloseCents;
export const changeLabel = (quote: Quote) =>
  percent.format(relativeChange(quote));
export const changeAmount = (quote: Quote) =>
  signedMoney.format(priceChange(quote) / 100);
export const direction = (change: number) =>
  change > 0 ? "gain" : change < 0 ? "loss" : "flat";
export const timeLabel = (ms: number) => utcTime.format(ms);
export const dateLabel = (ms: number, intraday: boolean) =>
  (intraday ? utcDateTime : utcDay).format(ms);
