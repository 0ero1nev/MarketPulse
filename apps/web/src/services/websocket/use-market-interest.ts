import { useEffect } from "react";
import { marketSocket } from "./market-socket";

export function useMarketInterest(symbols: readonly string[]) {
  const signature = [...new Set(symbols)].sort().join(",");
  useEffect(() => {
    if (signature) return marketSocket.retain(signature.split(","));
  }, [signature]);
}
