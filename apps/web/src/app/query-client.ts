import { QueryClient } from "@tanstack/react-query";
import { MarketApiError } from "../services/api/market";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: (failures, error) =>
          failures < 1 &&
          (!(error instanceof MarketApiError) || error.status >= 500),
      },
    },
  });
}
