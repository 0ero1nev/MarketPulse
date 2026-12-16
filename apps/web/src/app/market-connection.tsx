import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { marketQueryKey } from "../services/api/market";
import { marketSocket } from "../services/websocket/market-socket";
import { useMarketStore } from "../stores/market-store";

export function reconcileMarketQueries(client: QueryClient) {
  return useMarketStore.subscribe((next, previous) => {
    if (next.status === "live" && previous.status === "reconnecting") {
      void client.refetchQueries(
        {
          queryKey: marketQueryKey,
          type: "active",
          predicate: (query) => query.state.status === "error",
        },
        { cancelRefetch: false },
      );
    }
    if (!next.streamId || next.streamId === previous.streamId) return;
    const stream = next.streamId;
    const filters = {
      queryKey: marketQueryKey,
      predicate: ({ state }: { state: { data: unknown } }) => {
        if (previous.streamId) return true;
        const data = state.data;
        return Boolean(
          data &&
          typeof data === "object" &&
          "streamId" in data &&
          data.streamId !== stream,
        );
      },
    };
    void client.cancelQueries(filters).then(() => {
      if (useMarketStore.getState().streamId === stream)
        void client.invalidateQueries(filters);
    });
  });
}

export function MarketConnection() {
  const client = useQueryClient();
  useEffect(() => {
    const unsubscribe = reconcileMarketQueries(client);
    const retry = () => marketSocket.retryNow();
    window.addEventListener("online", retry);
    marketSocket.start();
    return () => {
      unsubscribe();
      window.removeEventListener("online", retry);
      marketSocket.stop();
    };
  }, [client]);
  return null;
}
