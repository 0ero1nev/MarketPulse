import { cent, micro, roundedDivision } from "./ledger";

const integers = new Intl.NumberFormat("en-US");
const wholeMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function decimal(
  units: bigint,
  scale: bigint,
  places: number,
  minimumPlaces = places,
) {
  const fraction = (units % scale).toString().padStart(places, "0");
  const decimals = fraction.replace(/0+$/, "").padEnd(minimumPlaces, "0");
  return integers.format(units / scale) + (decimals ? `.${decimals}` : "");
}

export function money(value: bigint | undefined, signed = false) {
  if (value === undefined) return "—";
  const cents = roundedDivision(value, cent);
  const magnitude = cents < 0n ? -cents : cents;
  const sign = cents < 0n ? "−" : signed && cents > 0n ? "+" : "";
  return `${sign}${wholeMoney.format(magnitude / 100n)}.${(magnitude % 100n).toString().padStart(2, "0")}`;
}

export const quantityLabel = (quantity: bigint) =>
  decimal(quantity, micro, 6, 0);
export const averageLabel = (basis: bigint, shares: bigint) =>
  `$${decimal(roundedDivision(basis, shares), micro, 6, 2)}`;

export function percentageUnits(part: bigint, total: bigint) {
  return total === 0n ? undefined : roundedDivision(part * 10_000n, total);
}

export function percentage(
  part: bigint | undefined,
  total: bigint | undefined,
  signed = false,
) {
  if (part === undefined || total === undefined) return "—";
  const units = percentageUnits(part, total);
  if (units === undefined) return "—";
  const sign = units < 0n ? "−" : signed && units > 0n ? "+" : "";
  return `${sign}${decimal(units < 0n ? -units : units, 100n, 2)}%`;
}

export function pnlTone(value: bigint | undefined) {
  return value === undefined || value === 0n
    ? ""
    : value > 0n
      ? "gain"
      : "loss";
}
