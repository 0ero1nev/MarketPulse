import { useLayoutEffect, useRef } from "react";

export function useTransactionSignal() {
  const controller = useRef<AbortController | undefined>(undefined);
  useLayoutEffect(() => {
    const active = new AbortController();
    controller.current = active;
    return () => active.abort();
  }, []);
  return controller;
}
