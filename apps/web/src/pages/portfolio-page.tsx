import type { StocksResponse } from "@marketpulse/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { StatusPanel } from "../components/status-panel";
import { PortfolioHistory } from "../features/portfolio/components/portfolio-history";
import {
  PortfolioHoldings,
  PortfolioSummary,
} from "../features/portfolio/components/positions";
import { PortfolioTransactions } from "../features/portfolio/components/transactions";
import { replayLedger, type Ledger } from "../features/portfolio/domain/ledger";
import {
  usePortfolioClock,
  usePortfolioMarket,
} from "../features/portfolio/hooks/use-portfolio-market";
import { usePortfolio } from "../features/portfolio/stores/portfolio-store";
import { stocksQuery } from "../services/api/market";

export default function PortfolioPage() {
  const transactions = usePortfolio((state) => state.transactions);
  const warning = usePortfolio((state) => state.storageWarning);
  const ledger = useMemo(() => replayLedger(transactions), [transactions]);
  const market = useQuery(stocksQuery());
  const now = usePortfolioClock();
  const stocks = market.data?.stocks ?? [];

  return (
    <>
      <div className="page-heading">
        <h1>Portfolio</h1>
        <p>
          Record past trades and value your holdings using simulated quotes.
        </p>
      </div>
      <div className="portfolio-stack">
        {warning && (
          <p className="inline-message" role="alert">
            {warning}
          </p>
        )}
        {market.isError && (
          <StatusPanel
            kind="error"
            title="Market prices could not be refreshed"
          >
            <button
              className="button"
              type="button"
              onClick={() => void market.refetch()}
            >
              Retry market prices
            </button>
          </StatusPanel>
        )}
        {market.isPending && (
          <StatusPanel kind="loading" title="Loading the stock directory…" />
        )}
        <PortfolioValuation ledger={ledger} universe={market.data} now={now} />
        <PortfolioTransactions trades={ledger.trades} stocks={stocks} />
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
}: {
  ledger: Ledger;
  universe: StocksResponse | undefined;
  now: number;
}) {
  const value = usePortfolioMarket(ledger, universe, now);
  return (
    <>
      <PortfolioSummary value={value} />
      <PortfolioHoldings value={value} universe={universe?.stocks ?? []} />
    </>
  );
}
