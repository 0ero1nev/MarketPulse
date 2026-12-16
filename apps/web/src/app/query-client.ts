import { QueryClient } from "@tanstack/react-query";
import { MarketApiError } from "../services/api/market";

import { useMarketStore } from "../stores/market-store";

const liveRefreshEnabled = () => useMarketStore.getState().status !== "paused";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: liveRefreshEnabled,
        refetchOnReconnect: liveRefreshEnabled,
        retry: (failures, error) =>
          failures < 1 &&
          (!(error instanceof MarketApiError) || error.status >= 500),
      },
    },
  });
}
