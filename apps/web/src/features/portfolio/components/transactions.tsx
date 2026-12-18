import type { StockWithQuote } from "@marketpulse/shared";
import { useMutation } from "@tanstack/react-query";
import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { EmptyState, LoadingButton } from "../../../components/feedback";
import {
  TableRowSpacer,
  useTableRowWindow,
} from "../../../components/table-row-window";
import { simulateLoading } from "../../../services/loading-simulation";
import { type Ledger, type Transaction } from "../domain/ledger";
import { useTransactionSignal } from "../hooks/use-transaction-signal";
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
  const [focusedId, setFocusedId] = useState<string>();
  const count = trades.length;
  const focusedTrade = focusedId
    ? trades.findIndex(({ transaction }) => transaction.id === focusedId)
    : -1;
  const { scroller, header, virtualized, indices, updateWindow } =
    useTableRowWindow(count, focusedTrade < 0 ? -1 : count - 1 - focusedTrade);
  const heading = useRef<HTMLHeadingElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const lifetime = useTransactionSignal();
  const deleting = useRef(false);
  const remove = usePortfolio((state) => state.remove);

  useLayoutEffect(() => {
    if (editor || deletion) area.current?.focus();
  }, [editor, deletion]);

  function close() {
    heading.current?.focus();
    setEditor(undefined);
    setDeletion(undefined);
  }

  const deleteMutation = useMutation({
    networkMode: "always",
    mutationFn: async ({ id, signal }: { id: string; signal: AbortSignal }) => {
      const latency = simulateLoading("transaction", signal);
      if (latency) await latency;
      signal.throwIfAborted();
      remove(id);
    },
  });

  async function deleteTransaction(id: string) {
    const signal = lifetime.current?.signal;
    if (deleting.current || !signal || signal.aborted) return;
    deleting.current = true;
    try {
      await deleteMutation.mutateAsync({ id, signal });
      if (!signal.aborted) close();
    } catch {
      // The error is displayed in the confirmation panel.
    } finally {
      deleting.current = false;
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
          disabled={!stocks.length || deleteMutation.isPending}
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
              {deleteMutation.isError && (
                <p className="inline-message" role="alert">
                  {deleteMutation.error.message}
                </p>
              )}
              <div className="portfolio-actions">
                {deleteMutation.isPending && (
                  <span className="sr-only" role="status">
                    Deleting transaction…
                  </span>
                )}
                <LoadingButton
                  pending={deleteMutation.isPending}
                  pendingLabel="Deleting transaction…"
                  onClick={() => void deleteTransaction(deletion.id)}
                >
                  Confirm deletion
                </LoadingButton>
                <button
                  className="button"
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={close}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {count ? (
        <div
          ref={scroller}
          className={
            virtualized
              ? "portfolio-table-scroll transaction-table-windowed"
              : "portfolio-table-scroll"
          }
          onScroll={updateWindow}
          role="region"
          aria-label="Transactions table scroll area"
          tabIndex={0}
        >
          <table
            className="portfolio-table"
            aria-rowcount={count + 1}
            onFocus={(event) => {
              setFocusedId(event.target.closest("tr")?.dataset.transactionId);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setFocusedId(undefined);
              }
            }}
          >
            <caption className="sr-only">
              Recorded transactions, latest first
            </caption>
            <thead ref={header}>
              <tr aria-rowindex={1}>
                <th scope="col">Execution time (local)</th>
                <th scope="col">Stock</th>
                <th scope="col">Side</th>
                <th scope="col">Quantity</th>
                <th scope="col">Price (USD)</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {indices.map((index, position) => {
                const trade = trades[count - 1 - index];
                if (!trade) return null;
                const { transaction } = trade;
                return (
                  <Fragment key={transaction.id}>
                    <TableRowSpacer
                      columns={6}
                      rows={index - (indices[position - 1] ?? -1) - 1}
                    />
                    <tr
                      aria-rowindex={index + 2}
                      data-transaction-id={transaction.id}
                    >
                      <td>
                        <time
                          dateTime={new Date(
                            transaction.executedAt,
                          ).toISOString()}
                        >
                          {executedTime.format(transaction.executedAt)}
                        </time>
                      </td>
                      <th scope="row">{transaction.symbol}</th>
                      <td>{transaction.side}</td>
                      <td>{transaction.quantity}</td>
                      <td>${transaction.price}</td>
                      <td>
                        {transaction.source ? (
                          transaction.source === "opening" ? (
                            "Starter holding"
                          ) : (
                            "Simulated fill"
                          )
                        ) : (
                          <div className="portfolio-actions">
                            <button
                              className="button"
                              type="button"
                              aria-label={`Edit ${transaction.symbol} ${transaction.side.toLowerCase()}`}
                              disabled={
                                !stocks.length || deleteMutation.isPending
                              }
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
                              disabled={deleteMutation.isPending}
                              onClick={() => {
                                deleteMutation.reset();
                                setEditor(undefined);
                                setDeletion(transaction);
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
              <TableRowSpacer
                columns={6}
                rows={count - (indices.at(-1) ?? -1) - 1}
              />
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No transactions yet" />
      )}
    </section>
  );
}
