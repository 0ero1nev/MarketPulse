import type { StockWithQuote } from "@marketpulse/shared";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { EmptyState } from "../../../components/feedback";
import { type Ledger, type Transaction } from "../domain/ledger";
import { usePortfolio } from "../stores/portfolio-store";
import { TransactionForm } from "./transaction-form";

const executedTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "medium",
});

export function PortfolioTransactions({
  trades,
  stocks,
  availability,
}: {
  trades: Ledger["trades"];
  stocks: StockWithQuote[];
  availability?: ReactNode;
}) {
  const [editor, setEditor] = useState<Transaction | "new">();
  const [deletion, setDeletion] = useState<Transaction>();
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const remove = usePortfolio((state) => state.remove);

  useLayoutEffect(() => {
    if (editor || deletion) area.current?.focus();
  }, [editor, deletion]);

  function close() {
    heading.current?.focus();
    setEditor(undefined);
    setDeletion(undefined);
    setError("");
  }

  function deleteTransaction(id: string) {
    try {
      remove(id);
      close();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Transaction could not be deleted.",
      );
    }
  }

  return (
    <section className="panel" aria-labelledby="portfolio-transactions-heading">
      <header className="panel-header">
        <h2 ref={heading} tabIndex={-1} id="portfolio-transactions-heading">
          Transaction history
        </h2>
        <button
          className="button button-primary"
          type="button"
          onClick={() => {
            setDeletion(undefined);
            setEditor("new");
          }}
          disabled={!stocks.length}
        >
          Add transaction
        </button>
      </header>
      {availability && (
        <div className="portfolio-panel-body">{availability}</div>
      )}
      {(editor || deletion) && (
        <div ref={area} tabIndex={-1} className="portfolio-editor">
          {editor && (
            <TransactionForm
              key={editor === "new" ? "new" : editor.id}
              stocks={stocks}
              transaction={editor === "new" ? undefined : editor}
              onDone={close}
            />
          )}
          {deletion && (
            <div className="portfolio-panel-body">
              <p>
                Delete the {deletion.side.toLowerCase()} of {deletion.quantity}{" "}
                {deletion.symbol}?
              </p>
              {error && (
                <p className="inline-message" role="alert">
                  {error}
                </p>
              )}
              <div className="portfolio-actions">
                <button
                  className="button"
                  type="button"
                  onClick={() => deleteTransaction(deletion.id)}
                >
                  Confirm deletion
                </button>
                <button className="button" type="button" onClick={close}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {trades.length ? (
        <div
          className="portfolio-table-scroll"
          role="region"
          aria-label="Transactions table scroll area"
          tabIndex={0}
        >
          <table className="portfolio-table">
            <caption className="sr-only">
              Recorded transactions, latest first
            </caption>
            <thead>
              <tr>
                <th scope="col">Execution time (local)</th>
                <th scope="col">Stock</th>
                <th scope="col">Side</th>
                <th scope="col">Quantity</th>
                <th scope="col">Price (USD)</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...trades].reverse().map(({ transaction }) => (
                <tr key={transaction.id}>
                  <td>
                    <time
                      dateTime={new Date(transaction.executedAt).toISOString()}
                    >
                      {executedTime.format(transaction.executedAt)}
                    </time>
                  </td>
                  <th scope="row">{transaction.symbol}</th>
                  <td>{transaction.side}</td>
                  <td>{transaction.quantity}</td>
                  <td>${transaction.price}</td>
                  <td>
                    <div className="portfolio-actions">
                      <button
                        className="button"
                        type="button"
                        aria-label={`Edit ${transaction.symbol} ${transaction.side.toLowerCase()}`}
                        disabled={!stocks.length}
                        onClick={() => {
                          setDeletion(undefined);
                          setEditor(transaction);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="button"
                        type="button"
                        aria-label={`Delete ${transaction.symbol} ${transaction.side.toLowerCase()}`}
                        onClick={() => {
                          setError("");
                          setEditor(undefined);
                          setDeletion(transaction);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No transactions yet" />
      )}
    </section>
  );
}
