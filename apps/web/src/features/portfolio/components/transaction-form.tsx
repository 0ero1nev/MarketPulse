import type { StockWithQuote } from "@marketpulse/shared";
import { useState, type SubmitEvent } from "react";
import { SelectControl } from "../../../components/select-control";
import { type Transaction } from "../domain/ledger";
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
  const [error, setError] = useState("");

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const symbol = String(values.get("symbol"));
    const side = values.get("side");
    const time = String(values.get("executedAt"));
    try {
      if (!stocks.some(({ stock }) => stock.symbol === symbol))
        throw new Error("Choose a stock from the simulated market.");
      if (side !== "BUY" && side !== "SELL")
        throw new Error("Choose buy or sell.");
      const executedAt =
        transaction &&
        new Date(time).getTime() === new Date(initialTime).getTime()
          ? transaction.executedAt
          : new Date(time).getTime();
      save(
        {
          symbol,
          side,
          executedAt,
          quantity: String(values.get("quantity")).trim(),
          price: String(values.get("price")).trim(),
        },
        transaction?.id,
      );
      onDone();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Transaction could not be saved.",
      );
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
        Enter a recorded trade. Quantity and execution price accept up to six
        decimal places.
      </p>
      <div className="portfolio-fields">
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
      </div>
      {error && (
        <p className="inline-message" role="alert">
          {error}
        </p>
      )}
      <div className="portfolio-actions">
        <button type="submit" className="button button-primary">
          Save transaction
        </button>
        <button type="button" className="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
