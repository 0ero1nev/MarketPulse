import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { PageLoader, Skeleton } from "../../../components/feedback";

const tradeSides = [
  { value: "BUY", label: "Buy" },
  { value: "SELL", label: "Sell" },
] as const;
type TradeRequest = { symbol: string; side: (typeof tradeSides)[number] };
const OpenTrade = createContext<((request: TradeRequest) => void) | undefined>(
  undefined,
);

const StockTradeForm = lazy(() =>
  import("./simulated-trade").then(({ StockTradeForm }) => ({
    default: StockTradeForm,
  })),
);

export function TradeLinks({ symbol }: { symbol: string }) {
  const open = useContext(OpenTrade);
  return (
    <div className="trade-links">
      {tradeSides.map((side) => (
        <button
          key={side.value}
          className="button trade-link"
          type="button"
          aria-haspopup="dialog"
          aria-label={`${side.label} ${symbol}`}
          onClick={() => open?.({ symbol, side })}
        >
          {side.label}
        </button>
      ))}
    </div>
  );
}

export function StockTradeProvider({ children }: { children: ReactNode }) {
  const [trade, setTrade] = useState<TradeRequest>();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, [trade]);

  function dismiss() {
    dialog.current?.close();
    setTrade(undefined);
  }

  return (
    <OpenTrade.Provider value={setTrade}>
      {children}
      {trade &&
        createPortal(
          <dialog
            ref={dialog}
            className="panel trade-dialog"
            aria-labelledby={titleId}
            onCancel={(event) => {
              event.preventDefault();
              dismiss();
            }}
          >
            <header className="panel-header">
              <h2 id={titleId}>
                {trade.side.label} {trade.symbol}
              </h2>
              <button type="button" className="button" onClick={dismiss}>
                Close
              </button>
            </header>
            <Suspense
              fallback={<PageLoader label="Opening simulated trade…" />}
            >
              <StockTradeForm
                symbol={trade.symbol}
                side={trade.side.value}
                titleId={titleId}
              />
            </Suspense>
          </dialog>,
          document.body,
        )}
    </OpenTrade.Provider>
  );
}

export function TradeLinksSkeleton() {
  return (
    <div className="trade-links">
      {tradeSides.map(({ value }) => (
        <Skeleton
          key={value}
          width="2.75rem"
          className="trade-link skeleton-control"
        />
      ))}
    </div>
  );
}
