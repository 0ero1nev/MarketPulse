import type { StockWithQuote } from "@marketpulse/shared";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type SubmitEvent } from "react";
import { LoadingButton } from "../../../components/feedback";
import { SelectControl } from "../../../components/select-control";
import { simulateLoading } from "../../../services/loading-simulation";
import { type Transaction } from "../domain/ledger";
import { useTransactionSignal } from "../hooks/use-transaction-signal";
import { usePortfolio } from "../stores/portfolio-store";

function localInput(ms: number) {
  const date = new Date(ms);
  const local = new Date(ms - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 23);
}

export function TransactionForm({
  stocks,
  transaction,
  onDone,
}: {
  stocks: StockWithQuote[];
  transaction?: Transaction | undefined;
  onDone(): void;
}) {
  const save = usePortfolio((state) => state.save);
  const [initialTime] = useState(() =>
    localInput(transaction?.executedAt ?? Date.now()),
  );
  const lifetime = useTransactionSignal();
  const submitting = useRef(false);
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: async ({
      values,
      signal,
    }: {
      values: FormData;
      signal: AbortSignal;
    }) => {
      const symbol = String(values.get("symbol"));
      const side = values.get("side");
      const time = String(values.get("executedAt"));
      if (!stocks.some(({ stock }) => stock.symbol === symbol))
        throw new Error("Choose a stock from the simulated market.");
      if (side !== "BUY" && side !== "SELL")
        throw new Error("Choose buy or sell.");
      const executedAt =
        transaction &&
        new Date(time).getTime() === new Date(initialTime).getTime()
          ? transaction.executedAt
          : new Date(time).getTime();
      const latency = simulateLoading("transaction", signal);
      if (latency) await latency;
      signal.throwIfAborted();
      return save(
        {
          symbol,
          side,
          executedAt,
          quantity: String(values.get("quantity")).trim(),
          price: String(values.get("price")).trim(),
        },
        transaction?.id,
      );
    },
    onSuccess: (_, { signal }) => {
      if (!signal.aborted) onDone();
    },
  });

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const signal = lifetime.current?.signal;
    if (submitting.current || !signal || signal.aborted) return;
    submitting.current = true;
    try {
      await mutation.mutateAsync({
        values: new FormData(event.currentTarget),
        signal,
      });
    } catch {
      // Keep the editor open so the mutation error can be corrected and retried.
      submitting.current = false;
    }
  }

  return (
    <form
      className="portfolio-panel-body"
      onSubmit={submit}
      aria-labelledby="transaction-form-heading"
    >
      <h3 id="transaction-form-heading" className="portfolio-form-heading">
        {transaction ? "Edit transaction" : "Add transaction"}
      </h3>
      <p className="muted">
        Record a past trade made outside this account. It updates holdings and
        leaves simulated cash unchanged.
      </p>
      <fieldset className="portfolio-fields" disabled={mutation.isPending}>
        <label className="field">
          <span>Stock</span>
          <SelectControl
            name="symbol"
            required
            defaultValue={transaction?.symbol ?? ""}
          >
            <option value="" disabled>
              Select stock
            </option>
            {stocks.map(({ stock }) => (
              <option key={stock.symbol} value={stock.symbol}>
                {stock.symbol} · {stock.name}
              </option>
            ))}
          </SelectControl>
        </label>
        <label className="field">
          <span>Side</span>
          <SelectControl name="side" defaultValue={transaction?.side ?? "BUY"}>
            <option value="BUY">Buy</option>
            <option value="SELL">Sell</option>
          </SelectControl>
        </label>
        <label className="field">
          <span>Quantity</span>
          <input
            name="quantity"
            type="text"
            inputMode="decimal"
            required
            defaultValue={transaction?.quantity}
          />
        </label>
        <label className="field">
          <span>Execution price (USD)</span>
          <input
            name="price"
            type="text"
            inputMode="decimal"
            required
            defaultValue={transaction?.price}
          />
        </label>
        <label className="field">
          <span>Execution time (local)</span>
          <input
            name="executedAt"
            type="datetime-local"
            step="0.001"
            required
            defaultValue={initialTime}
          />
        </label>
      </fieldset>
      {mutation.isError && (
        <p className="inline-message" role="alert">
          {mutation.error.message}
        </p>
      )}
      <div className="portfolio-actions">
        {mutation.isPending && (
          <span className="sr-only" role="status">
            Saving transaction…
          </span>
        )}
        <LoadingButton
          type="submit"
          className="button button-primary"
          pending={mutation.isPending}
          pendingLabel="Saving transaction…"
        >
          Save transaction
        </LoadingButton>
        <button
          type="button"
          className="button"
          onClick={onDone}
          disabled={mutation.isPending}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
