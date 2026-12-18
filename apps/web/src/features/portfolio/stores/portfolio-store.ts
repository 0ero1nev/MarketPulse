import { create } from "zustand";
import { replayLedger, type Transaction } from "../domain/ledger";

export const portfolioStorageKey = "marketpulse.portfolio.v1";
type Draft = Omit<Transaction, "id" | "source">;
type SimulatedOrder = Pick<Draft, "symbol" | "side" | "quantity"> & {
  priceCents: number;
};

function openingPositions(): Transaction[] {
  const executedAt = Date.now() - 86_400_000;
  return [
    { symbol: "AAPL", quantity: "10", price: "237.50" },
    { symbol: "MSFT", quantity: "5", price: "426.80" },
    { symbol: "NVDA", quantity: "15", price: "134.90" },
  ].map((trade) => ({
    ...trade,
    id: `opening-${trade.symbol}`,
    side: "BUY",
    source: "opening",
    executedAt,
  }));
}

interface PortfolioState {
  transactions: Transaction[];
  storageWarning?: string;
  save(draft: Draft, id?: string): void;
  execute(order: SimulatedOrder): Transaction;
  remove(id: string): void;
}

export function createPortfolioStore() {
  let initial: Transaction[] = [];
  let storageWarning: string | undefined;
  try {
    const stored = localStorage.getItem(portfolioStorageKey);
    const raw: unknown =
      stored === null ? openingPositions() : JSON.parse(stored);
    if (!Array.isArray(raw)) throw new Error("Invalid ledger");
    replayLedger(raw);
    initial = raw;
    if (stored === null)
      localStorage.setItem(portfolioStorageKey, JSON.stringify(initial));
  } catch {
    storageWarning =
      "Saved transactions could not be loaded. Changes may be available only in this session.";
  }

  return create<PortfolioState>((set, get) => {
    function commit(transactions: Transaction[]) {
      replayLedger(transactions);
      try {
        localStorage.setItem(portfolioStorageKey, JSON.stringify(transactions));
        set({ transactions });
      } catch {
        set({
          transactions,
          storageWarning:
            "Browser storage is unavailable. Changes are available only in this session.",
        });
      }
    }

    return {
      transactions: initial,
      ...(storageWarning ? { storageWarning } : {}),
      save(draft, id) {
        if (draft.executedAt > Date.now())
          throw new Error("Enter an execution time in the past.");
        const current = get().transactions;
        if (
          id &&
          !current.some(
            (transaction) => transaction.id === id && !transaction.source,
          )
        ) {
          throw new Error("This transaction cannot be edited.");
        }
        const trade: Transaction = { ...draft, id: id ?? crypto.randomUUID() };
        commit(
          id
            ? current.map((old) => (old.id === id ? trade : old))
            : [...current, trade],
        );
      },
      execute({ symbol, side, quantity, priceCents }) {
        if (!Number.isSafeInteger(priceCents) || priceCents <= 0) {
          throw new Error("A valid simulated quote is required.");
        }
        const cents = BigInt(priceCents);
        const trade: Transaction = {
          id: crypto.randomUUID(),
          symbol,
          side,
          quantity,
          price: `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`,
          executedAt: Date.now(),
          source: "simulated",
        };
        commit([...get().transactions, trade]);
        return trade;
      },
      remove(id) {
        if (
          get().transactions.some(
            (transaction) => transaction.id === id && transaction.source,
          )
        ) {
          throw new Error("This transaction cannot be deleted.");
        }
        commit(
          get().transactions.filter((transaction) => transaction.id !== id),
        );
      },
    };
  });
}

export const usePortfolio = createPortfolioStore();
