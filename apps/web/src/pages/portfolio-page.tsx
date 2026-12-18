import { symbolSchema, type StocksResponse } from "@marketpulse/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import { useLocation } from "react-router";
import {
  EmptyState,
  ErrorState,
  PageLoader,
  RefreshingIndicator,
} from "../components/feedback";
import { QueryFeedback } from "../components/query-feedback";
import {
  HoldingsTableSkeleton,
  PortfolioOverviewSkeleton,
} from "../features/portfolio/components/portfolio-skeleton";
import { PortfolioHistory } from "../features/portfolio/components/portfolio-history";
import {
  PortfolioHoldings,
  PortfolioSummary,
} from "../features/portfolio/components/positions";
import { PortfolioTransactions } from "../features/portfolio/components/transactions";
import { SimulatedTrade } from "../features/portfolio/components/simulated-trade";
import { replayLedger, type Ledger } from "../features/portfolio/domain/ledger";
import {
  usePortfolioClock,
  usePortfolioMarket,
} from "../features/portfolio/hooks/use-portfolio-market";
import { usePortfolio } from "../features/portfolio/stores/portfolio-store";
import { stocksQuery } from "../services/api/market";

export default function PortfolioPage() {
  const { search, key } = useLocation();
  const params = new URLSearchParams(search);
  const symbol = symbolSchema.safeParse(params.get("symbol"));
  const side = params.get("side");
  const prefill =
    symbol.success && (side === "buy" || side === "sell")
      ? ({ symbol: symbol.data, side } as const)
      : undefined;
  const transactions = usePortfolio((state) => state.transactions);
  const warning = usePortfolio((state) => state.storageWarning);
  const ledger = useMemo(() => replayLedger(transactions), [transactions]);
  const market = useQuery(stocksQuery());
  const now = usePortfolioClock();
  const stocks = market.data?.stocks ?? [];
  const loading = market.isPending && ledger.positions.size > 0;
  const tradePanel = (
    <SimulatedTrade
      key={prefill ? key : "default"}
      universe={market.data}
      loading={market.isPending}
      prefill={prefill}
    />
  );

  return (
    <>
      <div className="page-heading">
        <div className="heading-feedback">
          <h1>Portfolio</h1>
          {market.isRefetching && (
            <RefreshingIndicator>Refreshing market prices…</RefreshingIndicator>
          )}
        </div>
        <p>
          Practice buying and selling stocks with simulated cash and quotes.
        </p>
      </div>
      <div className="portfolio-stack">
        {warning && (
          <p className="inline-message" role="alert">
            {warning}
          </p>
        )}
        {!market.data && market.isError ? (
          <div className="panel">
            <ErrorState
              title="Market prices couldn't load"
              retryLabel="Retry market prices"
              onRetry={() => void market.refetch()}
            />
          </div>
        ) : market.data ? (
          <QueryFeedback
            query={market}
            failure="Market refresh failed. Showing the last available prices."
            retryLabel="Retry market prices"
          />
        ) : null}
        {market.data && !stocks.length && (
          <div className="panel">
            <EmptyState title="No stocks are available for portfolio pricing" />
          </div>
        )}
        {loading ? (
          <PageLoader
            label={
              market.isPaused
                ? "Waiting for a network connection…"
                : "Loading portfolio prices…"
            }
          >
            <div className="portfolio-stack">
              <PortfolioOverviewSkeleton
                rows={ledger.positions.size}
                cash={ledger.cash}
              >
                {tradePanel}
              </PortfolioOverviewSkeleton>
              <HoldingsTableSkeleton rows={ledger.positions.size} />
            </div>
          </PageLoader>
        ) : (
          <PortfolioValuation ledger={ledger} universe={market.data} now={now}>
            {tradePanel}
          </PortfolioValuation>
        )}
        <PortfolioTransactions
          trades={ledger.trades}
          stocks={stocks}
          availability={
            market.isPending && !loading ? (
              <RefreshingIndicator paused={market.isPaused}>
                {market.isPaused
                  ? "Waiting for a network connection…"
                  : "Loading stocks for new transactions…"}
              </RefreshingIndicator>
            ) : undefined
          }
        />
        {!!transactions.length && (
          <PortfolioHistory ledger={ledger} now={now} />
        )}
      </div>
    </>
  );
}

function PortfolioValuation({
  ledger,
  universe,
  now,
  children,
}: {
  ledger: Ledger;
  universe: StocksResponse | undefined;
  now: number;
  children: ReactNode;
}) {
  const value = usePortfolioMarket(ledger, universe, now);
  return (
    <>
      <PortfolioSummary value={value} cash={ledger.cash} />
      {children}
      <PortfolioHoldings value={value} universe={universe?.stocks ?? []} />
    </>
  );
}
