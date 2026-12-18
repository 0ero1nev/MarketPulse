export interface Transaction {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: string;
  price: string;
  executedAt: number;
  source?: "opening" | "simulated";
}

export interface Position {
  shares: bigint;
  basis: bigint;
}

export const micro = 1_000_000n;
export const dollar = micro * micro;
export const cent = dollar / 100n;
const startingCash = 10_000n * dollar;
const transactionSymbol = /^[A-Z][A-Z0-9.]{0,9}$/;

// Accept plain decimals up to one billion, with at most six fractional digits.
export function parseUnits(value: string): bigint | undefined {
  const match = /^(\d{1,10})(?:\.(\d{1,6}))?$/.exec(value);
  if (!match || match[0] !== value) return;
  const units =
    BigInt(match[1]!) * micro + BigInt((match[2] ?? "").padEnd(6, "0"));
  if (units > 0n && units <= 1_000_000_000n * micro) return units;
}

export function roundedDivision(
  numerator: bigint,
  denominator: bigint,
): bigint {
  const magnitude = numerator < 0n ? -numerator : numerator;
  const rounded = (magnitude + denominator / 2n) / denominator;
  return numerator < 0n ? -rounded : rounded;
}

function isTransaction(value: unknown): value is Transaction {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Partial<Transaction>;
  return (
    typeof t.id === "string" &&
    /^[a-zA-Z0-9-]{1,80}$/.test(t.id) &&
    typeof t.symbol === "string" &&
    transactionSymbol.test(t.symbol) &&
    (t.side === "BUY" || t.side === "SELL") &&
    (t.source === undefined ||
      t.source === "simulated" ||
      (t.source === "opening" && t.side === "BUY")) &&
    typeof t.quantity === "string" &&
    typeof t.price === "string" &&
    typeof t.executedAt === "number" &&
    Number.isSafeInteger(t.executedAt) &&
    t.executedAt > 0 &&
    t.executedAt <= 8_640_000_000_000_000
  );
}

export function replayLedger(transactions: readonly unknown[]) {
  const entries = transactions.map((value) => {
    if (!isTransaction(value)) throw new Error("Invalid transaction record.");
    const shares = parseUnits(value.quantity);
    const price = parseUnits(value.price);
    if (shares === undefined || price === undefined) {
      throw new Error(
        "Enter a positive quantity and price with up to six decimal places.",
      );
    }
    return { transaction: value, shares, amount: shares * price };
  });
  // Equal timestamps preserve insertion order, including when editing a transaction.
  entries.sort((a, b) => a.transaction.executedAt - b.transaction.executedAt);

  const positions = new Map<string, Position>();
  const ids = new Set<string>();
  let realized = 0n;
  let cash = startingCash;
  const trades = entries.map(({ transaction, shares, amount }) => {
    const { id, symbol, side, source } = transaction;
    if (ids.has(id)) throw new Error("Duplicate transaction ID.");
    ids.add(id);
    const current = positions.get(symbol) ?? { shares: 0n, basis: 0n };
    if (side === "SELL" && shares > current.shares) {
      throw new Error(
        `This ledger sells more ${symbol} shares than it holds at the time of a sale.`,
      );
    }
    let next: Position;
    if (side === "BUY") {
      next = { shares: current.shares + shares, basis: current.basis + amount };
    } else {
      const removed =
        shares === current.shares
          ? current.basis
          : roundedDivision(current.basis * shares, current.shares);
      next = {
        shares: current.shares - shares,
        basis: current.basis - removed,
      };
      realized += amount - removed;
    }
    if (next.shares === 0n) positions.delete(symbol);
    else positions.set(symbol, next);
    const tradeFlow = side === "BUY" ? amount : -amount;
    if (source === "simulated") {
      cash -= tradeFlow;
      if (cash < 0n) {
        throw new Error("Insufficient cash. Enter a smaller buy quantity.");
      }
    }
    return {
      transaction,
      sharesDelta: side === "BUY" ? shares : -shares,
      tradeFlow,
    };
  });

  return { positions, trades, realized, cash };
}

export type Ledger = ReturnType<typeof replayLedger>;
