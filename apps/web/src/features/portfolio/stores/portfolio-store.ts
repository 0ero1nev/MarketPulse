import { create } from "zustand";
import { replayLedger, type Transaction } from "../domain/ledger";

export const portfolioStorageKey = "marketpulse.portfolio.v1";
type Draft = Omit<Transaction, "id">;

interface PortfolioState {
  transactions: Transaction[];
  storageWarning?: string;
  save(draft: Draft, id?: string): void;
  remove(id: string): void;
}

export function createPortfolioStore() {
  let initial: Transaction[] = [];
  let storageWarning: string | undefined;
  try {
    const raw: unknown = JSON.parse(
      localStorage.getItem(portfolioStorageKey) ?? "[]",
    );
    if (!Array.isArray(raw)) throw new Error("Invalid ledger");
    replayLedger(raw);
    initial = raw;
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
        if (id && !current.some((transaction) => transaction.id === id)) {
          throw new Error("This transaction is no longer available.");
        }
        const trade = { ...draft, id: id ?? crypto.randomUUID() };
        commit(
          id
            ? current.map((old) => (old.id === id ? trade : old))
            : [...current, trade],
        );
      },
      remove(id) {
        commit(
          get().transactions.filter((transaction) => transaction.id !== id),
        );
      },
    };
  });
}

export const usePortfolio = createPortfolioStore();
